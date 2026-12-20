// The engine sends a reading every ~20 ms, and each one is a little
// different. Drawn raw, the charts flicker and their axes jump. These helpers
// steady them across frames.

/** Moves `current` the given fraction of the way to `target`. */
export function approach(current: number, target: number, fraction: number): number {
  return current + (target - current) * fraction;
}

export interface CurveAverager {
  /** Blends a new curve into the running average and returns the average. */
  add(curve: Float32Array): Float32Array;
  reset(): void;
}

/** A running average of curves, where each new curve counts for `newCurveWeight` (0–1). */
export function createCurveAverager(newCurveWeight: number): CurveAverager {
  let average: Float32Array | null = null;
  return {
    add(curve) {
      // A different length means a different sample rate: start over.
      if (!average || average.length !== curve.length) {
        average = Float32Array.from(curve);
        return average;
      }
      for (let index = 0; index < curve.length; index++) {
        average[index] = approach(average[index] as number, curve[index] as number, newCurveWeight);
      }
      return average;
    },
    reset() {
      average = null;
    },
  };
}

/**
 * A chart's vertical scale: it grows at once when the signal gets louder, so
 * nothing is cut off, and shrinks slowly when it gets quieter, so it doesn't
 * pump with every wobble.
 */
export function createScaleFollower(growFraction: number, shrinkFraction: number) {
  let scale: number | null = null;
  return {
    follow(target: number): number {
      if (scale === null) scale = target;
      else scale = approach(scale, target, target > scale ? growFraction : shrinkFraction);
      return scale;
    },
    reset() {
      scale = null;
    },
  };
}
