// Easing for what's drawn frame by frame. The amounts were chosen by eye at
// 60 frames per second; these turn them into the same motion at any rate.

export const REFERENCE_FRAMES_PER_SECOND = 60;

/**
 * The fraction of the way to cover in `frames` reference frames, when each
 * one covers `fractionPerFrame` of what's left.
 */
export function fractionCovered(fractionPerFrame: number, frames: number): number {
  return 1 - (1 - fractionPerFrame) ** frames;
}

/** 0 up to `from`, 1 past `to`, and an S-shaped curve between them. */
export function smoothStep(from: number, to: number, value: number): number {
  const progress = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return progress * progress * (3 - 2 * progress);
}
