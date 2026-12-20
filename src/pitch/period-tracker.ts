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
// The opposite mistake has to be undone too: a wave that repeats every T
// samples also lines up at 2T, 3T…, so a tracker stuck on a multiple of the
// real period would keep finding a dip there forever. When plain YIN finds a
// clear dip at a whole fraction of the tracked period, a higher note is
// sounding, and the tracker moves to it.

import type { YinDetector, YinResult } from "../dsp/yin";

export interface PeriodTrackerSettings {
  /** Seconds after a pluck before its period is locked in. */
  trackingStartsAfter: number;
  /** How close to a whole multiple of a period counts as one, as a fraction of it. */
  multiplePeriodTolerance: number;
}

export interface PeriodTracker {
  /** Analyzes one window; `sinceOnset` is the time since the current sound started, in seconds. */
  detect(samples: Float32Array, sinceOnset: number): YinResult;
}

/** The shortest whole multiple that counts: twice the period. */
const SMALLEST_MULTIPLE = 2;

export function createPeriodTracker(detector: YinDetector, settings: PeriodTrackerSettings): PeriodTracker {
  /** Period of the plucked string, in samples, or null before it's locked in. */
  let trackedPeriod: number | null = null;

  /** Whether `longerPeriod` is 2, 3, 4… times `shorterPeriod`. */
  function isWholeMultiple(longerPeriod: number, shorterPeriod: number): boolean {
    const ratio = longerPeriod / shorterPeriod;
    const nearestMultiple = Math.round(ratio);
    const relativeDistance = Math.abs(ratio - nearestMultiple) / nearestMultiple;
    return nearestMultiple >= SMALLEST_MULTIPLE && relativeDistance <= settings.multiplePeriodTolerance;
  }

  return {
    detect(samples, sinceOnset) {
      detector.analyze(samples);
      const plain = detector.firstDip();

      // A new pluck: forget the previous string, and don't lock in during the attack.
      if (sinceOnset < settings.trackingStartsAfter) {
        trackedPeriod = null;
        return plain;
      }

      if (trackedPeriod !== null) {
        const higherNoteIsSounding = plain.period !== null && isWholeMultiple(trackedPeriod, plain.period);
        if (!higherNoteIsSounding) {
          const nearTracked = detector.dipNear(trackedPeriod);
          if (nearTracked.period !== null) {
            // Follows the string as the peg turns.
            trackedPeriod = nearTracked.period;
            return nearTracked;
          }
          if (plain.period !== null && isWholeMultiple(plain.period, trackedPeriod)) {
            // The plucked string faded under the ones ringing along: not a new note.
            return { frequency: null, confidence: plain.confidence, period: null };
          }
        }
      }

      // First reading after the attack, a higher note, or a different string
      // played without a clear pluck. Nothing found keeps the current string.
      if (plain.period !== null) trackedPeriod = plain.period;
      return plain;
    },
  };
}
