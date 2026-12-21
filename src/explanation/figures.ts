// The explanation's illustrations (spec §6), in reading order. The copy in
// content/<language>/como-funciona.md names one per block with these ids.

export const FIGURE_IDS = ["string", "samples", "harmonics", "fft", "slide", "dips", "parabola", "ruler"] as const;
export type FigureId = (typeof FIGURE_IDS)[number];

export function isFigureId(value: unknown): value is FigureId {
  return FIGURE_IDS.some((figureId) => figureId === value);
}
