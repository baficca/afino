// Detects when a new sound starts (a pluck), so the display can skip the
// unstable attack (see docs/pitch-detection.md). It watches
// the level of the newest samples between readings: a sudden jump means a
// string was just played, even if the previous note was still ringing.

export interface OnsetSettings {
  /** How many times louder than the previous reading the level must get. */
  riseRatio: number;
  /** The level (RMS) must also reach at least this, so noise near silence doesn't count. */
  minimumLevel: number;
}

export interface OnsetDetector {
  /** Feeds the level of the samples since the last reading; true when a sound just started. */
  isOnset(newestLevel: number): boolean;
}

export function createOnsetDetector(settings: OnsetSettings): OnsetDetector {
  let previousLevel = 0;
  return {
    isOnset(newestLevel) {
      const isLoudEnough = newestLevel >= settings.minimumLevel;
      const jumped = newestLevel >= previousLevel * settings.riseRatio;
      previousLevel = newestLevel;
      return isLoudEnough && jumped;
    },
  };
}

/** Root mean square: the typical size of the samples, a measure of loudness (0–1). */
export function rootMeanSquare(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumOfSquares = 0;
  for (const sample of samples) sumOfSquares += sample * sample;
  return Math.sqrt(sumOfSquares / samples.length);
}
