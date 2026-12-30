// How tall each bar of the crown is: the sound's spectrum around the ring,
// lows at the bottom and highs at the top, mirrored left and right.

import { loudnessBetween } from "./loudness";

export const BAR_COUNT = 144;

/** Frequencies at the bottom and the top of the ring, in Hz: from a 5-string bass's lowest note to the highs of a string's harmonics. */
const LOWEST_FREQUENCY = 30;
const HIGHEST_FREQUENCY = 5000;
export const CROWN_MAX_FREQUENCY = HIGHEST_FREQUENCY;

/** A harmonic this weak has no bar, and one this strong a full one (amplitudes, drawn in decibels). */
const QUIETEST_MAGNITUDE = 0.001;
const LOUDEST_MAGNITUDE = 0.1;

export interface Spectrum {
  /** Strength of each frequency from 0 Hz, entry k being k × binWidth Hz. */
  magnitudes: Float32Array;
  binWidth: number;
}

/** Writes each bar's height to `heights`, from 0 to 1. Bar 0 is at the top, and they go around clockwise. */
export function barHeightsOfSpectrum(spectrum: Spectrum, heights: Float32Array): void {
  /** From the bottom of the ring to the top. */
  const barsPerSide = heights.length / 2;
  for (let bar = 0; bar < heights.length; bar++) {
    const barsFromBottom = Math.abs(bar - barsPerSide);
    const lowEdge = frequencyAt((barsFromBottom - 0.5) / barsPerSide);
    const highEdge = frequencyAt((barsFromBottom + 0.5) / barsPerSide);
    const magnitude = strongestBetween(spectrum, lowEdge, highEdge);
    heights[bar] = loudnessBetween(magnitude, QUIETEST_MAGNITUDE, LOUDEST_MAGNITUDE);
  }
}

/** The frequency at a position from the bottom (0) to the top (1), on a logarithmic axis. */
function frequencyAt(position: number): number {
  return LOWEST_FREQUENCY * (HIGHEST_FREQUENCY / LOWEST_FREQUENCY) ** position;
}

/**
 * The strongest magnitude in a range. High bars span many bins, and take the
 * tallest; low bars are narrower than a bin, and take the values between bins.
 */
function strongestBetween(spectrum: Spectrum, lowFrequency: number, highFrequency: number): number {
  const { magnitudes, binWidth } = spectrum;
  let strongest = Math.max(
    interpolatedMagnitude(spectrum, lowFrequency),
    interpolatedMagnitude(spectrum, highFrequency),
  );
  const lastBin = Math.min(magnitudes.length - 1, Math.floor(highFrequency / binWidth));
  for (let bin = Math.ceil(lowFrequency / binWidth); bin <= lastBin; bin++) {
    strongest = Math.max(strongest, magnitudes[bin] as number);
  }
  return strongest;
}

function interpolatedMagnitude({ magnitudes, binWidth }: Spectrum, frequency: number): number {
  const exactBin = Math.min(frequency / binWidth, magnitudes.length - 1);
  const binBelow = Math.floor(exactBin);
  const binAbove = Math.min(binBelow + 1, magnitudes.length - 1);
  const below = magnitudes[binBelow] as number;
  const above = magnitudes[binAbove] as number;
  return below + (above - below) * (exactBin - binBelow);
}
