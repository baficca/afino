import type { SpectrumAnalysis, YinAnalysis } from "./types";

/** What the AudioWorklet posts to the main thread after each analysis. */
export interface AnalysisMessage {
  frequency: number | null;
  confidence: number;
  /** RMS of the analysis window, 0–1. */
  level: number;
  /** Seconds since the current sound started. */
  sinceOnset: number;
  /** A copy of the analysis window, oldest sample first. */
  samples: Float32Array;
  /** These two are present while the main thread asks for them (an `AnalysisRequest` posted to the worklet). */
  yin?: YinAnalysis;
  spectrum?: SpectrumAnalysis;
}

/** Name the processor is registered under, shared by both sides. */
export const PITCH_PROCESSOR_NAME = "afino-pitch";
