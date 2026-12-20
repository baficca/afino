// Runs on the audio thread. Keeps the latest window of microphone samples
// and, every ENGINE.samplesBetweenReadings samples, runs YIN on it and posts
// the result to the main thread.

import { createSpectrumAnalyzer } from "../dsp/spectrum";
import { createYinDetector } from "../dsp/yin";
import { type AnalysisMessage, PITCH_PROCESSOR_NAME } from "./analysis-message";
import { ENGINE } from "./engine-settings";
import { createOnsetDetector, rootMeanSquare } from "./onset";
import { createPeriodTracker, type TrackedResult } from "./period-tracker";
import { type AnalysisRequest, NO_ANALYSIS, type SpectrumAnalysis, type YinAnalysis } from "./types";

// Globals of the AudioWorklet scope, which TypeScript's DOM types don't include.
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processorConstructor: new () => AudioWorkletProcessor): void;

class PitchProcessor extends AudioWorkletProcessor {
  private readonly detector = createYinDetector({
    bufferSize: ENGINE.bufferSize,
    sampleRate,
    minFrequency: ENGINE.minFrequency,
    maxFrequency: ENGINE.maxFrequency,
    threshold: ENGINE.yinThreshold,
    trackingThreshold: ENGINE.yinTrackingThreshold,
  });
  private readonly tracker = createPeriodTracker(this.detector, {
    trackingStartsAfter: ENGINE.trackingStartsAfter,
    multiplePeriodTolerance: ENGINE.multiplePeriodTolerance,
  });
  /** Runs only while the "Compare with FFT" tab is visible. */
  private readonly spectrumAnalyzer = createSpectrumAnalyzer({
    bufferSize: ENGINE.bufferSize,
    sampleRate,
    maxFrequency: ENGINE.maxFrequency,
    zeroPaddingFactor: ENGINE.spectrumZeroPadding,
  });
  private readonly onsetDetector = createOnsetDetector({
    riseRatio: ENGINE.onsetRiseRatio,
    minimumLevel: ENGINE.onsetMinimumLevel,
  });

  /** Circular buffer: the newest sample is written at `writeIndex`, overwriting the oldest. */
  private readonly ringBuffer = new Float32Array(ENGINE.bufferSize);
  private writeIndex = 0;
  /** The ring buffer unrolled into time order, which is what YIN reads. */
  private readonly window = new Float32Array(ENGINE.bufferSize);

  private samplesSinceReading = 0;
  private totalSamples = 0;
  /** Sample count when the current sound started. */
  private onsetAtSample = 0;
  /** Which analysis data the main thread wants with each reading. */
  private analysisRequest: AnalysisRequest = NO_ANALYSIS;

  constructor() {
    super();
    this.port.onmessage = (event: MessageEvent<AnalysisRequest>) => {
      this.analysisRequest = event.data;
    };
  }

  process(inputs: Float32Array[][]): boolean {
    // Mono: the first channel of the first input. It's missing while the
    // microphone is still connecting.
    const channel = inputs[0]?.[0];
    if (!channel) return true;

    for (const sample of channel) {
      this.ringBuffer[this.writeIndex] = sample;
      this.writeIndex = (this.writeIndex + 1) % ENGINE.bufferSize;
    }
    this.totalSamples += channel.length;
    this.samplesSinceReading += channel.length;

    if (this.samplesSinceReading >= ENGINE.samplesBetweenReadings) {
      this.samplesSinceReading -= ENGINE.samplesBetweenReadings;
      this.analyze();
    }
    // Keep the processor alive while the node exists.
    return true;
  }

  private analyze() {
    this.unrollRingBuffer();

    const newestSamples = this.window.subarray(ENGINE.bufferSize - ENGINE.samplesBetweenReadings);
    if (this.onsetDetector.isOnset(rootMeanSquare(newestSamples))) this.onsetAtSample = this.totalSamples;

    const sinceOnset = (this.totalSamples - this.onsetAtSample) / sampleRate;
    const result = this.tracker.detect(this.window, sinceOnset);
    const samples = this.window.slice();
    const message: AnalysisMessage = {
      frequency: result.frequency,
      confidence: result.confidence,
      level: rootMeanSquare(this.window),
      sinceOnset,
      samples,
    };
    const transferred: ArrayBuffer[] = [samples.buffer];
    if (this.analysisRequest.yin) {
      const normalizedDifference = Float32Array.from(this.detector.normalizedDifference);
      message.yin = this.yinAnalysis(result, normalizedDifference);
      transferred.push(normalizedDifference.buffer);
    }
    if (this.analysisRequest.spectrum) {
      this.spectrumAnalyzer.analyze(this.window);
      const magnitudes = this.spectrumAnalyzer.magnitudes.slice();
      message.spectrum = this.spectrumAnalysis(magnitudes);
      transferred.push(magnitudes.buffer);
    }
    // Transferring hands the copies' memory over instead of cloning them again.
    this.port.postMessage(message, transferred);
  }

  /** `normalizedDifference` is a copy of the detector's CMNDF: single precision is plenty for drawing, and halves it. */
  private yinAnalysis(result: TrackedResult, normalizedDifference: Float32Array): YinAnalysis {
    return {
      normalizedDifference,
      minLag: this.detector.minLag,
      threshold: ENGINE.yinThreshold,
      period: result.period,
      followsString: result.followsString,
    };
  }

  /** `magnitudes` is a copy of the analyzer's, which is reused on the next reading. */
  private spectrumAnalysis(magnitudes: Float32Array): SpectrumAnalysis {
    return {
      magnitudes,
      binWidth: this.spectrumAnalyzer.binWidth,
      tallestPeak: this.spectrumAnalyzer.tallestPeak(ENGINE.minFrequency),
    };
  }

  /** Copies the ring buffer into `window`, oldest sample first. */
  private unrollRingBuffer() {
    const oldestPart = this.ringBuffer.subarray(this.writeIndex);
    const newestPart = this.ringBuffer.subarray(0, this.writeIndex);
    this.window.set(oldestPart, 0);
    this.window.set(newestPart, oldestPart.length);
  }
}

registerProcessor(PITCH_PROCESSOR_NAME, PitchProcessor);
