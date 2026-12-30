// The contract between the pitch source (the microphone and the AudioWorklet
// with YIN) and the UI. The UI knows nothing about audio: it only consumes
// frames.

export interface PitchFrame {
  /** Detected fundamental in Hz, or null when there's no reliable pitch. */
  frequency: number | null;
  /** Signal level (RMS of the analysis window, 0–1). */
  level: number;
  /** Detector confidence, 0–1. */
  confidence: number;
  /** Seconds since the current sound started (onset). */
  sinceOnset: number;
  /** Latest window of samples, for what's drawn live: the crown's spectrum and the small wave in the drawer's button. */
  samples: Float32Array;
  sampleRate: number;
  /** Timestamp in ms, on the `performance.now()` clock. */
  time: number;
  /** What YIN saw, for the "See the algorithm" drawer. Only present while requested. */
  yin?: YinAnalysis;
  /** The window's spectrum, for the "Compare with FFT" tab. Only present while requested. */
  spectrum?: SpectrumAnalysis;
}

/** YIN's view of the analysis window. */
export interface YinAnalysis {
  /** The CMNDF, indexed by lag in samples (0…longest lag examined). */
  normalizedDifference: Float32Array;
  /** Shortest lag examined, in samples: the highest frequency YIN looks for. */
  minLag: number;
  /** YIN's absolute threshold on the CMNDF. */
  threshold: number;
  /** The chosen period in samples, between lags, or null when no dip was chosen. */
  period: number | null;
  /** Whether the dip was picked near the string being followed, with a looser threshold. */
  followsString: boolean;
}

/** The analysis window's spectrum. */
export interface SpectrumAnalysis {
  /** Strength of each frequency from 0 Hz, entry k being k × binWidth Hz. */
  magnitudes: Float32Array;
  /** Hz between neighbouring entries of `magnitudes`. */
  binWidth: number;
  /** Frequency of the tallest peak in the detection range, in Hz: the naive FFT answer. Null in silence. */
  tallestPeak: number | null;
}

/** Which analysis data the UI wants with each frame. Copying it has a cost, so it's off by default. */
export interface AnalysisRequest {
  yin: boolean;
  spectrum: boolean;
}

export const NO_ANALYSIS: AnalysisRequest = { yin: false, spectrum: false };

export type MicPermission = "granted" | "prompt" | "denied";

export class PermissionDeniedError extends Error {
  constructor() {
    super("Microphone permission denied");
    this.name = "PermissionDeniedError";
  }
}

/**
 * Which of the browser's voice filters are on for the microphone, as the
 * browser reports them (a filter the browser doesn't have is left out).
 */
export interface InputProcessing {
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
  autoGainControl?: boolean;
  voiceIsolation?: boolean;
}

export interface PitchSource {
  /** Current permission, without prompting. */
  permission(): Promise<MicPermission>;
  /** Starts producing frames. Rejects with PermissionDeniedError when denied. */
  start(onFrame: (frame: PitchFrame) => void): Promise<void>;
  stop(): void;
  /** The microphone's voice filters once started, or null before that. */
  inputProcessing(): InputProcessing | null;
  /** Asks for analysis data with the frames from now on, including after a restart. */
  requestAnalysis(request: AnalysisRequest): void;
}
