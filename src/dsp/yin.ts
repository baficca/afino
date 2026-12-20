// YIN pitch detection (de Cheveigné & Kawahara, 2002).
//
// Instead of looking for the loudest frequency, YIN looks for the period: how
// many samples it takes for the wave to repeat. It compares the window with
// copies of itself shifted by every lag in the detection range, and keeps the
// first shift where the copy lines up well enough. The steps:
//
//   1. Difference function: for each lag, how different the wave is from
//      itself shifted by that lag (sum of squared differences).
//   2. Cumulative mean normalized difference (CMNDF): the same curve divided
//      by its own running average, so "small" means the same thing for loud
//      and quiet sounds, and the trivial match at lag 0 goes away.
//   3. Absolute threshold: the first dip below the threshold wins, even if a
//      later dip (a multiple of the period) is slightly deeper. That's what
//      avoids octave errors.
//      Octave check: when the note itself is much weaker than its 2nd
//      harmonic (a thick nylon string into a phone), the wave almost repeats
//      after half a period, and that dip can fall below the threshold. If
//      the dip at twice the chosen lag is much deeper, that's the note.
//   4. Parabolic interpolation: a parabola through the dip and its two
//      neighbours finds the true bottom between two samples.
//   5. Last repetition: the wave also lines up after 2, 3… periods. The
//      furthest of those dips that fits in the window is refined the same
//      way and divided by its number of periods. Anything that nudges a dip
//      (another string ringing, noise) nudges it by about the same amount at
//      every repetition, so dividing shrinks the error by that number.
//
// `dipNear` replaces step 3 when the period is already known from the
// previous readings: it takes the deepest dip close to that period instead
// of the first one below the threshold (see period-tracker.ts for why).
// Steps 1 and 2 run once per window in `analyze`, and both ways of picking
// a dip read from that.
//
// The difference function is computed with the FFT (step 1 below), which
// gives exactly the same numbers as the direct double loop in N·log₂(N) steps
// instead of N·lags, so it fits in the audio thread's time budget.

import { createFft, isPowerOfTwo } from "./fft";
import { SEMITONE_RATIO } from "./notes";

export interface YinSettings {
  /** Samples in each analysis window. Must be a power of two. */
  bufferSize: number;
  sampleRate: number;
  /** Lowest and highest fundamental to look for, in Hz. */
  minFrequency: number;
  maxFrequency: number;
  /** A dip in the CMNDF counts as the period when it falls below this value (0–1). */
  threshold: number;
  /**
   * With `dipNear`, the dip close to the expected period counts when it
   * falls below this value. Looser than `threshold`, because another string
   * ringing at the same time makes that dip shallower.
   */
  trackingThreshold: number;
}

export interface YinResult {
  /** Detected fundamental in Hz, or null when no dip fell below the threshold. */
  frequency: number | null;
  /** 1 − the CMNDF at the chosen dip: 1 is a perfect repetition, 0 is none. */
  confidence: number;
  /** The period in samples, with the fractional part from the interpolation, or null. */
  period: number | null;
}

export interface YinDetector {
  readonly settings: YinSettings;
  /** Shortest and longest lag examined, in samples. */
  readonly minLag: number;
  readonly maxLag: number;
  /** The CMNDF of the last analyzed window, indexed by lag (0…maxLag). */
  readonly normalizedDifference: Float64Array;
  /** Steps 1 and 2 on a new window. The dips below are picked from it. */
  analyze(samples: Float32Array): void;
  /** Steps 3–5: the first dip below the threshold. */
  firstDip(): YinResult;
  /**
   * The deepest dip within a semitone either way of `expectedPeriod` (in samples).
   * Frequency null when there's no clear dip in that range.
   */
  dipNear(expectedPeriod: number): YinResult;
  /** `analyze` followed by `firstDip`: plain YIN. */
  detect(samples: Float32Array): YinResult;
}

/** The parabola needs a neighbour on each side of the dip, so the smallest lag is 2. */
const SMALLEST_USABLE_LAG = 2;
const NO_RESULT: YinResult = { frequency: null, confidence: 0, period: null };
/**
 * How far off the first period may be, as a fraction of it (about 35 cents),
 * when looking for its later repetitions. Another string ringing along can
 * pull the first dip by more than a sample.
 */
const FIRST_PERIOD_MAX_RELATIVE_ERROR = 0.02;
/**
 * Octave check: the dip at twice the lag wins when it's less than this
 * fraction of the chosen dip's depth. A real note repeats about as well
 * after two periods as after one (a decaying string, slightly worse).
 */
const OCTAVE_CHECK_DEPTH_RATIO = 0.5;
/** Dips shallower than this are already near-perfect repetitions and skip the octave check. */
const OCTAVE_CHECK_MIN_DEPTH = 0.02;

export function createYinDetector(settings: YinSettings): YinDetector {
  const { bufferSize, sampleRate, minFrequency, maxFrequency, threshold } = settings;
  if (!isPowerOfTwo(bufferSize)) throw new Error(`YIN buffer size must be a power of two, got ${bufferSize}`);

  // A lag of N samples is one period of a wave at sampleRate / N Hz.
  const maxLag = Math.ceil(sampleRate / minFrequency);
  const minLag = Math.max(SMALLEST_USABLE_LAG, Math.floor(sampleRate / maxFrequency));
  // Every comparison covers the same number of samples, and the shifted copy
  // has to stay inside the buffer even at the longest lag.
  const comparisonLength = bufferSize - maxLag;
  if (comparisonLength <= maxLag) {
    throw new Error(`A ${bufferSize}-sample buffer is too short to find ${minFrequency} Hz at ${sampleRate} Hz`);
  }

  const fft = createFft(bufferSize);
  const workspace: DifferenceWorkspace = {
    fft,
    comparisonReal: new Float64Array(bufferSize),
    comparisonImaginary: new Float64Array(bufferSize),
    bufferReal: new Float64Array(bufferSize),
    bufferImaginary: new Float64Array(bufferSize),
    cumulativeEnergy: new Float64Array(bufferSize + 1),
  };
  const difference = new Float64Array(maxLag + 1);
  const normalizedDifference = new Float64Array(maxLag + 1);

  /** Steps 1 and 2, filling `difference` and `normalizedDifference`. */
  function analyze(samples: Float32Array) {
    if (samples.length !== bufferSize) throw new Error(`YIN expects ${bufferSize} samples, got ${samples.length}`);
    computeDifference(samples, comparisonLength, workspace, difference);
    computeNormalizedDifference(difference, normalizedDifference);
  }

  /**
   * Step 5: the period measured at the furthest repetition inside the window
   * that shows a clear dip, or `firstPeriod` if none does. Another string
   * ringing along can tilt the curve enough to hide a dip; the next closer
   * repetition is tried then.
   */
  function refineWithLastRepetition(firstPeriod: number): number {
    // The parabola at the last dip needs a neighbour on its right.
    const mostRepetitions = Math.floor((maxLag - 1) / firstPeriod);
    // Stays under half a period, so the search never reaches the neighbouring repetitions.
    const largestSearchRadius = Math.floor(firstPeriod / 2) - 1;
    for (let repetitions = mostRepetitions; repetitions >= 2; repetitions--) {
      const expectedLag = Math.round(firstPeriod * repetitions);
      const searchRadius = Math.min(Math.ceil(expectedLag * FIRST_PERIOD_MAX_RELATIVE_ERROR), largestSearchRadius);
      const firstLag = Math.max(minLag, expectedLag - searchRadius);
      const lastLag = Math.min(maxLag - 1, expectedLag + searchRadius);
      const dipLag = findDeepestLag(difference, firstLag, lastLag);
      // A minimum on the edge means the curve keeps falling past the range: no clear dip here.
      const isInsideRange = dipLag > firstLag && dipLag < lastLag;
      if (isInsideRange) return refineWithParabola(difference, dipLag) / repetitions;
    }
    return firstPeriod;
  }

  /** Step 3's octave check: `dipLag`, or twice it when the wave repeats much better there. */
  function preferOctaveBelow(dipLag: number): number {
    const depth = normalizedDifference[dipLag] as number;
    if (depth < OCTAVE_CHECK_MIN_DEPTH) return dipLag;
    const doubledLag = dipLag * 2;
    const searchRadius = Math.ceil(doubledLag * FIRST_PERIOD_MAX_RELATIVE_ERROR);
    const firstLag = doubledLag - searchRadius;
    const lastLag = Math.min(maxLag - 1, doubledLag + searchRadius);
    if (lastLag <= firstLag) return dipLag;
    const octaveBelowLag = findDeepestLag(normalizedDifference, firstLag, lastLag);
    const isInsideRange = octaveBelowLag > firstLag && octaveBelowLag < lastLag;
    const isMuchDeeper = (normalizedDifference[octaveBelowLag] as number) < depth * OCTAVE_CHECK_DEPTH_RATIO;
    return isInsideRange && isMuchDeeper ? octaveBelowLag : dipLag;
  }

  /** Steps 4 and 5, and the result for a chosen dip. */
  function resultAt(dipLag: number): YinResult {
    const period = refineWithLastRepetition(refineWithParabola(difference, dipLag));
    return {
      frequency: sampleRate / period,
      confidence: confidenceFromDepth(normalizedDifference[dipLag] as number),
      period,
    };
  }

  return {
    settings,
    minLag,
    maxLag,
    normalizedDifference,

    analyze,

    firstDip() {
      const dipLag = findFirstDipBelowThreshold(normalizedDifference, minLag, maxLag, threshold);
      if (dipLag === null) {
        const deepest = Math.min(...normalizedDifference.subarray(minLag, maxLag));
        return { frequency: null, confidence: confidenceFromDepth(deepest), period: null };
      }
      return resultAt(preferOctaveBelow(dipLag));
    },

    dipNear(expectedPeriod) {
      // The neighbours on both ends must stay inside the examined lags.
      const firstLag = Math.max(minLag, Math.floor(expectedPeriod / SEMITONE_RATIO));
      const lastLag = Math.min(maxLag - 1, Math.ceil(expectedPeriod * SEMITONE_RATIO));
      if (firstLag > lastLag) return NO_RESULT;
      const dipLag = findDeepestLag(normalizedDifference, firstLag, lastLag);
      const isInsideRange = dipLag > firstLag && dipLag < lastLag;
      const isClearEnough = (normalizedDifference[dipLag] as number) < settings.trackingThreshold;
      // A minimum on the edge of the range means the curve keeps falling outside it: not a dip here.
      if (!isInsideRange || !isClearEnough) return NO_RESULT;
      return resultAt(dipLag);
    },

    detect(samples) {
      analyze(samples);
      return this.firstDip();
    },
  };
}

interface DifferenceWorkspace {
  fft: ReturnType<typeof createFft>;
  comparisonReal: Float64Array;
  comparisonImaginary: Float64Array;
  bufferReal: Float64Array;
  bufferImaginary: Float64Array;
  /** cumulativeEnergy[i] = sum of the squares of the first i samples. */
  cumulativeEnergy: Float64Array;
}

/**
 * Step 1. For each lag τ, compares the first `comparisonLength` samples (x)
 * with the samples τ further on:
 *
 *   difference(τ) = Σ (x[j] − x[j + τ])²
 *
 * Expanding the square splits it into three sums: the energy of the
 * unshifted part, the energy of the shifted part, and twice their overlap
 * (the correlation). The energies come from a running total of squares, and
 * the correlation for every lag at once comes from the FFT: multiplying one
 * spectrum by the conjugate of the other and transforming back.
 */
function computeDifference(
  samples: Float32Array,
  comparisonLength: number,
  workspace: DifferenceWorkspace,
  difference: Float64Array,
) {
  const { fft, comparisonReal, comparisonImaginary, bufferReal, bufferImaginary, cumulativeEnergy } = workspace;
  const bufferSize = samples.length;

  cumulativeEnergy[0] = 0;
  for (let index = 0; index < bufferSize; index++) {
    const sample = samples[index] as number;
    cumulativeEnergy[index + 1] = (cumulativeEnergy[index] as number) + sample * sample;
    // The unshifted part is zero-padded to the buffer size. The longest lag
    // still reaches only the last sample, so the FFT's wrap-around never
    // mixes in samples from the start.
    comparisonReal[index] = index < comparisonLength ? sample : 0;
    comparisonImaginary[index] = 0;
    bufferReal[index] = sample;
    bufferImaginary[index] = 0;
  }

  fft.forward(comparisonReal, comparisonImaginary);
  fft.forward(bufferReal, bufferImaginary);
  // conj(comparison) × buffer, stored back in `bufferReal`/`bufferImaginary`.
  for (let index = 0; index < bufferSize; index++) {
    const comparisonRealPart = comparisonReal[index] as number;
    const comparisonImaginaryPart = -(comparisonImaginary[index] as number);
    const bufferRealPart = bufferReal[index] as number;
    const bufferImaginaryPart = bufferImaginary[index] as number;
    bufferReal[index] = comparisonRealPart * bufferRealPart - comparisonImaginaryPart * bufferImaginaryPart;
    bufferImaginary[index] = comparisonRealPart * bufferImaginaryPart + comparisonImaginaryPart * bufferRealPart;
  }
  fft.inverse(bufferReal, bufferImaginary);
  const correlation = bufferReal;

  const energyBetween = (start: number, end: number) =>
    (cumulativeEnergy[end] as number) - (cumulativeEnergy[start] as number);
  const unshiftedEnergy = energyBetween(0, comparisonLength);
  for (let lag = 0; lag < difference.length; lag++) {
    const shiftedEnergy = energyBetween(lag, lag + comparisonLength);
    const overlap = correlation[lag] as number;
    const exactDifference = unshiftedEnergy + shiftedEnergy - 2 * overlap;
    // Rounding in the FFT can leave a tiny negative where the true value is 0.
    difference[lag] = Math.max(0, exactDifference);
  }
}

/**
 * Step 2. Divides each value by the average of the difference over all
 * shorter lags:
 *
 *   normalized(τ) = difference(τ) / ((1/τ) · Σ difference(1…τ))
 *
 * It starts at 1 (by definition at lag 0), stays around 1 where the wave
 * doesn't repeat, and dips toward 0 where it does.
 */
function computeNormalizedDifference(difference: Float64Array, normalized: Float64Array) {
  normalized[0] = 1;
  let runningSum = 0;
  for (let lag = 1; lag < difference.length; lag++) {
    const value = difference[lag] as number;
    runningSum += value;
    const runningAverage = runningSum / lag;
    // Silence makes everything 0; treat it as "no repetition" rather than dividing by zero.
    normalized[lag] = runningAverage > 0 ? value / runningAverage : 1;
  }
}

/**
 * Step 3. The first lag where the curve falls below the threshold, followed
 * down to the bottom of that dip. Null when the curve never gets that low.
 */
function findFirstDipBelowThreshold(
  normalized: Float64Array,
  minLag: number,
  maxLag: number,
  threshold: number,
): number | null {
  // Stops one short of maxLag so the dip always has a right-hand neighbour.
  for (let lag = minLag; lag < maxLag; lag++) {
    if ((normalized[lag] as number) >= threshold) continue;
    let bottom = lag;
    while (bottom + 1 < maxLag && (normalized[bottom + 1] as number) < (normalized[bottom] as number)) bottom++;
    return bottom;
  }
  return null;
}

/** The lag with the lowest value between `firstLag` and `lastLag`, inclusive. */
function findDeepestLag(values: Float64Array, firstLag: number, lastLag: number): number {
  let deepestLag = firstLag;
  for (let lag = firstLag + 1; lag <= lastLag; lag++) {
    if ((values[lag] as number) < (values[deepestLag] as number)) deepestLag = lag;
  }
  return deepestLag;
}

/**
 * Step 4. Fits a parabola through the dip and its two neighbours and returns
 * where its lowest point is, between samples. Uses the raw difference, as
 * the paper recommends, because the normalization slightly skews the shape.
 */
function refineWithParabola(values: Float64Array, lag: number): number {
  const left = values[lag - 1] as number;
  const center = values[lag] as number;
  const right = values[lag + 1] as number;
  const curvature = left - 2 * center + right;
  // A flat or upside-down parabola has no lowest point to move to.
  if (curvature <= 0) return lag;
  const offsetFromCenter = (left - right) / (2 * curvature);
  return lag + offsetFromCenter;
}

function confidenceFromDepth(normalizedDepth: number): number {
  return Math.min(1, Math.max(0, 1 - normalizedDepth));
}
