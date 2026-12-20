// Runs on the audio thread. Keeps the latest window of microphone samples
// and, every ENGINE.samplesBetweenReadings samples, runs YIN on it and posts
// the result to the main thread.

import { createYinDetector } from "../dsp/yin";
import { type AnalysisMessage, PITCH_PROCESSOR_NAME } from "./analysis-message";
import { ENGINE } from "./engine-settings";
import { createOnsetDetector, rootMeanSquare } from "./onset";
import { createPeriodTracker } from "./period-tracker";

// Globals of the AudioWorklet scope, which TypeScript's DOM types don't include.
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processorConstructor: new () => AudioWorkletProcessor): void;

class PitchProcessor extends AudioWorkletProcessor {
  private readonly tracker = createPeriodTracker(
    createYinDetector({
      bufferSize: ENGINE.bufferSize,
      sampleRate,
      minFrequency: ENGINE.minFrequency,
      maxFrequency: ENGINE.maxFrequency,
      threshold: ENGINE.yinThreshold,
      trackingThreshold: ENGINE.yinTrackingThreshold,
    }),
    { trackingStartsAfter: ENGINE.trackingStartsAfter, multiplePeriodTolerance: ENGINE.multiplePeriodTolerance },
  );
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
    const { frequency, confidence } = this.tracker.detect(this.window, sinceOnset);
    const message: AnalysisMessage = {
      frequency,
      confidence,
      level: rootMeanSquare(this.window),
      sinceOnset,
      samples: this.window.slice(),
    };
    // Transferring hands the copy's memory over instead of cloning it again.
    this.port.postMessage(message, [message.samples.buffer]);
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
