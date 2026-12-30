// Analysis settings for the real pitch source. Shared by the
// AudioWorklet and the tests, so the tests check the values that ship.
// docs/pitch-detection.md lists each value with its reason.

export const ENGINE = {
  /** Samples in each analysis window: about 85 ms at 48 kHz. */
  bufferSize: 4096,
  /** Samples between readings: about 21 ms at 48 kHz. */
  samplesBetweenReadings: 1024,
  /** Detection range, in Hz. B0 on a 5-string bass is 30.87 Hz. */
  minFrequency: 30,
  maxFrequency: 1500,
  /** YIN's absolute threshold on the CMNDF. */
  yinThreshold: 0.15,
  /**
   * Threshold for the dip near the tracked period. Looser, because another
   * string ringing along makes that dip shallower (about 0.3 when the other
   * string is half as loud, in the tests).
   */
  yinTrackingThreshold: 0.4,
  /**
   * Seconds after a pluck before its period is locked in for tracking. Covers
   * the 85 ms analysis window, so it holds only the new sound, whose own
   * string still dominates the strings ringing along with it.
   */
  trackingStartsAfter: 0.1,
  /** How close a period must be to a whole multiple of the tracked one to count as one (fraction of it). */
  multiplePeriodTolerance: 0.03,
  /**
   * The spectrum for the "Compare with FFT" tab is computed with an FFT this
   * many times longer than the window, padded with zeros, so its curve is
   * drawn smooth (about 2.9 Hz between points at 48 kHz).
   */
  spectrumZeroPadding: 4,
  /** A sound starts when the level of the newest samples jumps by at least this factor… */
  onsetRiseRatio: 2,
  /** …and ends up at least this loud (RMS), so noise flickering near silence doesn't count. */
  onsetMinimumLevel: 0.005,
} as const;
