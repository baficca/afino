// The figures the sand gathers into, after Ernst Chladni's: on a vibrating
// plate, sand leaves the parts that move and collects on the lines that stay
// still. Which figure goes with which note is an aesthetic choice, not a
// measurement of the instrument.
//
// The still lines are where this is zero, with u and v measured from the
// plate's center in plate units:
//
//   cos(N·u)·cos(M·v) − cos(M·u)·cos(N·v)        N = n·π/2, M = m·π/2

/** How many half waves cross the plate in each of the two patterns that make a figure. */
export interface Figure {
  n: number;
  m: number;
}

/**
 * One figure per remainder of the MIDI number. With 11 of them, no two strings
 * of a preset share one (with 12, a guitar's E2 and E4 would). `m` stays at
 * least 2 above `n`: closer than that, the figure degenerates, and a flat note
 * lowers `m` further.
 */
export const FIGURES: readonly Figure[] = [
  { n: 1, m: 4 },
  { n: 2, m: 6 },
  { n: 1, m: 5 },
  { n: 3, m: 6 },
  { n: 4, m: 7 },
  { n: 1, m: 6 },
  { n: 3, m: 5 },
  { n: 2, m: 5 },
  { n: 2, m: 7 },
  { n: 3, m: 7 },
  { n: 4, m: 6 },
];

/** Out of tune, `m` moves by this much per cent, which distorts the figure… */
const DISTORTION_PER_CENT = 0.012;
/** …and trembles around that by this much per cent, this fast. */
const WOBBLE_PER_CENT = 0.0012;
const WOBBLE_RADIANS_PER_SECOND = 9;

/** Added to the squared gradient, so grains don't leap where the plate is nearly flat. */
const FLAT_GRADIENT_GUARD = 1.5;

/** The figure's two spatial frequencies (N and M), in radians per plate unit. */
export interface PlateWaves {
  nFrequency: number;
  mFrequency: number;
}

export function figureForNote(midiNumber: number): Figure {
  return FIGURES[midiNumber % FIGURES.length] as Figure;
}

/** The plate's waves for a figure distorted by a deviation of `cents`. */
export function plateWaves(figure: Figure, cents: number, seconds: number): PlateWaves {
  const wobble = Math.sin(seconds * WOBBLE_RADIANS_PER_SECOND) * WOBBLE_PER_CENT;
  const distortedM = figure.m + cents * (DISTORTION_PER_CENT + wobble);
  return { nFrequency: (figure.n * Math.PI) / 2, mFrequency: (distortedM * Math.PI) / 2 };
}

/** How far the plate moves at a point: zero on the still lines. */
export function plateValue({ nFrequency, mFrequency }: PlateWaves, u: number, v: number): number {
  return Math.cos(nFrequency * u) * Math.cos(mFrequency * v) - Math.cos(mFrequency * u) * Math.cos(nFrequency * v);
}

/**
 * Writes to `step` the move from (u, v) to about the nearest still line, in
 * plate units. It's one step of Newton's method: the value times its gradient,
 * over the squared gradient. It fills an object the caller reuses, because it
 * runs for every grain on every frame.
 */
export function stepToStillLine(
  { nFrequency, mFrequency }: PlateWaves,
  u: number,
  v: number,
  step: { u: number; v: number },
): void {
  const cosNU = Math.cos(nFrequency * u);
  const cosMU = Math.cos(mFrequency * u);
  const cosNV = Math.cos(nFrequency * v);
  const cosMV = Math.cos(mFrequency * v);
  const value = cosNU * cosMV - cosMU * cosNV;
  const gradientU = -nFrequency * Math.sin(nFrequency * u) * cosMV + mFrequency * Math.sin(mFrequency * u) * cosNV;
  const gradientV = -mFrequency * cosNU * Math.sin(mFrequency * v) + nFrequency * cosMU * Math.sin(nFrequency * v);
  const squaredGradient = gradientU * gradientU + gradientV * gradientV;
  const scale = -value / (squaredGradient + FLAT_GRADIENT_GUARD);
  step.u = gradientU * scale;
  step.v = gradientV * scale;
}
