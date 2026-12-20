// Keeps following the string that was plucked, even when other strings
// ring along with it.
//
// Plucking one string makes the others vibrate in sympathy wherever their
// harmonics coincide: E4 is the 3rd harmonic of A2, and G3's 3rd harmonic
// is D3's 4th. The sum of two strings only repeats when both do, so its
// period is a whole multiple of the plucked string's: E4 + A2 repeats at
// 110 Hz, G3 + D3 at 49 Hz. Plain YIN finds that longer period and reports
// the wrong note, and it does so for several readings in a row, because
// consecutive windows share most of their samples.
//
// Right after a pluck, the plucked string dominates, so plain YIN gets it
// right. From then on, until the next pluck, the tracker asks YIN for the dip
// near the period it's following, which stays at the plucked string. A plain
// reading that lands on a multiple of that period is the mixture, and is
// dropped instead of shown.
//
// The tracker must also let go when another string takes over without a
// pluck being noticed (a quiet string played while a louder one still
// rings):
//
// - Plain YIN only finds a clear dip where the sound really repeats, so when
//   it lands anywhere other than the tracked string or a multiple of its
//   period, that's the string now sounding. This includes a whole fraction
//   of the tracked period: a wave that repeats every T samples also lines up
//   at 2T, 3T…, so a tracker stuck on a multiple of the real period would
//   otherwise keep finding a dip there forever.
// - Guitar strings are tuned in simple ratios, so a new string and the old
//   one together also repeat at a multiple of the old period (E4 and B3,
//   4:3, repeat at 82.4 Hz). When that mixture shows up and the tracked
//   string is no longer clear in it, the clearest string among the mixture's
//   whole fractions (half, a third, a quarter… of its period) is the one now
//   sounding.

import { SEMITONE_RATIO } from "../dsp/notes";
import type { YinDetector, YinResult } from "../dsp/yin";

export interface PeriodTrackerSettings {
  /** Seconds after a pluck before its period is locked in. */
  trackingStartsAfter: number;
  /** How close to a whole multiple of a period counts as one, as a fraction of it. */
  multiplePeriodTolerance: number;
}

export interface TrackedResult extends YinResult {
  /**
   * Whether the dip was picked near the string being followed, where the
   * looser tracking threshold applies, rather than as plain YIN's first dip
   * below the threshold.
   */
  followsString: boolean;
}

export interface PeriodTracker {
  /** Analyzes one window; `sinceOnset` is the time since the current sound started, in seconds. */
  detect(samples: Float32Array, sinceOnset: number): TrackedResult;
}

/** The shortest whole multiple that counts: twice the period. */
const SMALLEST_MULTIPLE = 2;
/**
 * The largest multiple a mixture of two strings is searched for. Strings a
 * fourth apart (4:3) repeat together every 4 periods of the higher one, and a
 * major third (5:4, G to B) every 5; 6 leaves margin.
 */
const LARGEST_MIXTURE_MULTIPLE = 6;

export function createPeriodTracker(detector: YinDetector, settings: PeriodTrackerSettings): PeriodTracker {
  /** Period of the plucked string, in samples, or null before it's locked in. */
  let trackedPeriod: number | null = null;

  /** Whether two periods are within a semitone of each other: the same string, maybe being tuned. */
  function isSameString(period: number, otherPeriod: number): boolean {
    const ratio = period / otherPeriod;
    return ratio <= SEMITONE_RATIO && ratio >= 1 / SEMITONE_RATIO;
  }

  /** Whether `longerPeriod` is 2, 3, 4… times `shorterPeriod`. */
  function isWholeMultiple(longerPeriod: number, shorterPeriod: number): boolean {
    const ratio = longerPeriod / shorterPeriod;
    const nearestMultiple = Math.round(ratio);
    const relativeDistance = Math.abs(ratio - nearestMultiple) / nearestMultiple;
    return nearestMultiple >= SMALLEST_MULTIPLE && relativeDistance <= settings.multiplePeriodTolerance;
  }

  /** The clearest dip at a whole fraction of a mixture's period, or null when none is clear. */
  function clearestStringIn(mixturePeriod: number): YinResult | null {
    let clearest: YinResult | null = null;
    for (let multiple = SMALLEST_MULTIPLE; multiple <= LARGEST_MIXTURE_MULTIPLE; multiple++) {
      const candidatePeriod = mixturePeriod / multiple;
      if (candidatePeriod < detector.minLag) break;
      const candidate = detector.dipNear(candidatePeriod);
      if (candidate.period !== null && candidate.confidence > (clearest?.confidence ?? 0)) clearest = candidate;
    }
    return clearest;
  }

  const fromFirstDip = (result: YinResult): TrackedResult => ({ ...result, followsString: false });
  const fromTrackedString = (result: YinResult): TrackedResult => ({ ...result, followsString: true });

  return {
    detect(samples, sinceOnset) {
      detector.analyze(samples);
      const plain = detector.firstDip();

      // A new pluck: forget the previous string, and don't lock in during the attack.
      if (sinceOnset < settings.trackingStartsAfter) {
        trackedPeriod = null;
        return fromFirstDip(plain);
      }

      if (trackedPeriod !== null) {
        const plainIsMixture = plain.period !== null && isWholeMultiple(plain.period, trackedPeriod);
        const stillTrackedString = plain.period === null || isSameString(plain.period, trackedPeriod) || plainIsMixture;
        if (stillTrackedString) {
          const nearTracked = detector.dipNear(trackedPeriod);
          if (nearTracked.period !== null) {
            // Follows the string as the peg turns.
            trackedPeriod = nearTracked.period;
            return fromTrackedString(nearTracked);
          }
          if (plainIsMixture && plain.period !== null) {
            // The tracked string faded: another string in the mixture took over, or nothing clear is left.
            const newString = clearestStringIn(plain.period);
            if (newString) {
              trackedPeriod = newString.period;
              return fromTrackedString(newString);
            }
            return { frequency: null, confidence: plain.confidence, period: null, followsString: false };
          }
        }
      }

      // First reading after the attack, or another string now sounding.
      // Nothing found keeps the current string.
      if (plain.period !== null) trackedPeriod = plain.period;
      return fromFirstDip(plain);
    },
  };
}
