// The spectrum of a window of samples: how strong each frequency is. It
// feeds the "Compare with FFT" tab, which shows why the tallest peak (the
// naive answer) isn't always the note being played.
//
// Two steps make the picture readable:
//
// - A Hann window fades the samples in and out at the edges. Without it, the
//   abrupt start and end of the window smear every peak across the spectrum.
// - The window is padded with zeros to a longer FFT. That doesn't separate
//   peaks any better, but it samples the curve more finely, so it's drawn
//   smooth and the top of each peak is easier to find.

import { createFft } from "./fft";

export interface SpectrumSettings {
  /** Samples in each analysis window. */
  bufferSize: number;
  sampleRate: number;
  /** Highest frequency kept, in Hz. */
  maxFrequency: number;
  /** The FFT is this many times longer than the window. Must keep the FFT size a power of two. */
  zeroPaddingFactor: number;
}

export interface SpectrumAnalyzer {
  readonly settings: SpectrumSettings;
  /** Hz between neighbouring entries of `magnitudes`. */
  readonly binWidth: number;
  /**
   * Strength of each frequency from 0 Hz up to `maxFrequency`, entry k being
   * k × binWidth Hz. A sine of amplitude A peaks at about A.
   */
  readonly magnitudes: Float32Array;
  /** Fills `magnitudes` from a new window. */
  analyze(samples: Float32Array): void;
  /** Frequency of the tallest peak at or above `minFrequency`, in Hz, or null in silence. */
  tallestPeak(minFrequency: number): number | null;
}

/** Below this, the window is silent: no peak is reported. */
const SILENCE_MAGNITUDE = 1e-6;
/** A real FFT of a real signal puts half of a sine's amplitude at its positive frequency. */
const POSITIVE_FREQUENCY_SHARE = 0.5;

export function createSpectrumAnalyzer(settings: SpectrumSettings): SpectrumAnalyzer {
  const { bufferSize, sampleRate, maxFrequency, zeroPaddingFactor } = settings;
  const fftSize = bufferSize * zeroPaddingFactor;
  const fft = createFft(fftSize);
  const binWidth = sampleRate / fftSize;
  const binCount = Math.floor(maxFrequency / binWidth) + 1;

  const window = createHannWindow(bufferSize);
  // The window lowers the overall level; dividing by its sum brings a sine's peak back to its amplitude.
  const windowSum = window.reduce((sum, weight) => sum + weight, 0);
  const amplitudeScale = 1 / (windowSum * POSITIVE_FREQUENCY_SHARE);

  const real = new Float64Array(fftSize);
  const imaginary = new Float64Array(fftSize);
  const magnitudes = new Float32Array(binCount);

  return {
    settings,
    binWidth,
    magnitudes,

    analyze(samples) {
      if (samples.length !== bufferSize) {
        throw new Error(`Spectrum expects ${bufferSize} samples, got ${samples.length}`);
      }
      real.fill(0);
      imaginary.fill(0);
      for (let index = 0; index < bufferSize; index++) {
        real[index] = (samples[index] as number) * (window[index] as number);
      }
      fft.forward(real, imaginary);
      for (let bin = 0; bin < binCount; bin++) {
        magnitudes[bin] = Math.hypot(real[bin] as number, imaginary[bin] as number) * amplitudeScale;
      }
    },

    tallestPeak(minFrequency) {
      // The parabola needs a neighbour on each side of the peak.
      const firstBin = Math.max(1, Math.ceil(minFrequency / binWidth));
      const lastBin = binCount - 2;
      if (firstBin > lastBin) return null;
      let tallestBin = firstBin;
      for (let bin = firstBin + 1; bin <= lastBin; bin++) {
        if ((magnitudes[bin] as number) > (magnitudes[tallestBin] as number)) tallestBin = bin;
      }
      if ((magnitudes[tallestBin] as number) < SILENCE_MAGNITUDE) return null;
      return refinePeakBin(magnitudes, tallestBin) * binWidth;
    },
  };
}

/** Weights that rise from 0 to 1 and back to 0 across the window, following half a cosine wave. */
function createHannWindow(length: number): Float64Array {
  const window = new Float64Array(length);
  for (let index = 0; index < length; index++) {
    const positionInWindow = index / (length - 1);
    window[index] = 0.5 - 0.5 * Math.cos(2 * Math.PI * positionInWindow);
  }
  return window;
}

/**
 * Fits a parabola through the peak and its two neighbours and returns where
 * its top is, between bins. On a logarithmic scale a Hann-windowed peak is
 * close to a parabola, so the fit lands near the true frequency.
 */
function refinePeakBin(magnitudes: Float32Array, bin: number): number {
  const left = Math.log(Math.max(SILENCE_MAGNITUDE, magnitudes[bin - 1] as number));
  const center = Math.log(magnitudes[bin] as number);
  const right = Math.log(Math.max(SILENCE_MAGNITUDE, magnitudes[bin + 1] as number));
  const curvature = left - 2 * center + right;
  // A flat or upside-down parabola has no top to move to.
  if (curvature >= 0) return bin;
  const offsetFromCenter = (left - right) / (2 * curvature);
  return bin + offsetFromCenter;
}
