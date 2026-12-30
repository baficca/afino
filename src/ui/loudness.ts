// How loud a signal is, from 0 to 1, for what's drawn on the hero.

import { DISPLAY } from "../tuner/display";

/**
 * RMS drawn as full loudness: a bit above a low string played hard into a
 * phone. The high E, around 0.017, lands near the middle.
 */
const FULL_LEVEL = 0.1;

/**
 * Loudness of an RMS level, on a decibel scale (closer to how it's heard):
 * from 0 at the volume gate to 1 at `FULL_LEVEL`.
 */
export function loudnessOfLevel(level: number): number {
  return loudnessBetween(level, DISPLAY.volumeGate, FULL_LEVEL);
}

/** Where `level` sits between `quietLevel` (0) and `loudLevel` (1), measured in decibels and clamped. */
export function loudnessBetween(level: number, quietLevel: number, loudLevel: number): number {
  if (level <= quietLevel) return 0;
  const decibelsAboveQuiet = levelToDecibels(level) - levelToDecibels(quietLevel);
  const decibelRange = levelToDecibels(loudLevel) - levelToDecibels(quietLevel);
  return Math.min(1, decibelsAboveQuiet / decibelRange);
}

/** Decibels relative to full scale: 0 dB is a level of 1, and every −20 dB is ten times quieter. */
function levelToDecibels(level: number): number {
  const DECIBELS_PER_DECADE = 20;
  return DECIBELS_PER_DECADE * Math.log10(level);
}
