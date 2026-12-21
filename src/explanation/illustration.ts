// What every explanation illustration shares: the scene it draws into, and
// small drawing helpers. Coordinates are CSS pixels, from the top left.

import type { UiText } from "../i18n/pt";
import type { Palette } from "../ui/colors";

export interface Scene {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  colors: Palette;
  text: UiText["illustrations"];
  /** The drawer's chart labels, shared so both use the same words (axis, threshold). */
  chartText: UiText["charts"];
  /** Formats numbers in the page's language (decimal comma in Portuguese). */
  formatDecimal(value: number, fractionDigits: number): string;
}

export interface Illustration {
  /** Seconds the animation takes; the frame at this time is the final one. */
  duration: number;
  draw(scene: Scene, elapsedSeconds: number): void;
}

export type Point = readonly [x: number, y: number];

/** Technical labels use Commit Mono, like the drawer's charts. */
export const LABEL_FONT = "11px 'Commit Mono', ui-monospace, monospace";
/** Note names on the ruler use the UI font, a size up. */
export const NOTE_FONT = "600 14px Geist, ui-sans-serif, system-ui, sans-serif";
/** Gap between a label and the canvas edge, or between a label and its mark. */
export const LABEL_MARGIN = 6;
/** Baseline of a label row along the top edge. */
export const TOP_LABEL_BASELINE = 14;
/** Baseline of an axis label along the bottom edge. */
export const BOTTOM_LABEL_OFFSET = 6;
export const FULL_TURN = 2 * Math.PI;
/** The open A string of a guitar, the note most scenes follow. */
export const OPEN_A_STRING_FREQUENCY = 110;
/** Opacity of the stem that joins a measurement to the axis. */
export const STEM_OPACITY = 0.35;
/** Width of curves and guides, in CSS pixels. */
export const DEFAULT_LINE_WIDTH = 1.5;

/** Starts fast and slows down to a stop. */
export function easeOutCubic(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

/** How far a step that starts at `start` and lasts `duration` seconds has gone (0–1, eased). */
export function stepProgress(elapsedSeconds: number, start: number, duration: number): number {
  const linearProgress = Math.min(1, Math.max(0, (elapsedSeconds - start) / duration));
  return easeOutCubic(linearProgress);
}

/**
 * A guitar-like wave, one cycle per full turn of `phase`: the fundamental
 * plus a stronger 2nd harmonic and a weaker 3rd (spec §6, block 03).
 */
export const GUITAR_HARMONIC_STRENGTHS = [0.55, 0.8, 0.3] as const;
const GUITAR_HARMONIC_PHASES = [0, 0.6, 1.1] as const;
export function guitarWave(phase: number): number {
  let value = 0;
  GUITAR_HARMONIC_STRENGTHS.forEach((strength, index) => {
    const harmonicNumber = index + 1;
    value += strength * Math.sin(harmonicNumber * phase + (GUITAR_HARMONIC_PHASES[index] as number));
  });
  return value;
}

export function strokeLine(
  context: CanvasRenderingContext2D,
  points: readonly Point[],
  color: string,
  lineWidth = DEFAULT_LINE_WIDTH,
  dash: number[] = [],
) {
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.setLineDash(dash);
  context.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.stroke();
  context.setLineDash([]);
}

/** Fills the shape that joins `points`, in order. */
export function fillPolygon(context: CanvasRenderingContext2D, points: readonly Point[], color: string) {
  context.fillStyle = color;
  context.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.fill();
}

export function fillDot(context: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, FULL_TURN);
  context.fill();
}

export function drawLabel(
  context: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  color: string,
  align: CanvasTextAlign = "left",
) {
  context.font = LABEL_FONT;
  context.fillStyle = color;
  context.textAlign = align;
  context.fillText(label, x, y);
  context.textAlign = "left";
}

/** Writes a label along the bottom edge, ending at the right edge (an axis name or a status). */
export function drawBottomRightLabel(
  context: CanvasRenderingContext2D,
  label: string,
  canvasWidth: number,
  canvasHeight: number,
  color: string,
) {
  drawLabel(context, label, canvasWidth - LABEL_MARGIN, canvasHeight - BOTTOM_LABEL_OFFSET, color, "right");
}

/** Points of `curve` sampled every `step` pixels from `fromX` to `toX`. */
export function tracePoints(fromX: number, toX: number, step: number, curve: (x: number) => number): Point[] {
  const points: Point[] = [];
  for (let x = fromX; x <= toX; x += step) points.push([x, curve(x)]);
  return points;
}

/** Draws `label` just right of `x`, or just left of it when it wouldn't fit before the right edge. */
export function drawLabelBeside(
  context: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  color: string,
  canvasWidth: number,
) {
  context.font = LABEL_FONT;
  const fitsOnTheRight = x + LABEL_MARGIN + context.measureText(label).width <= canvasWidth - LABEL_MARGIN;
  if (fitsOnTheRight) drawLabel(context, label, x + LABEL_MARGIN, y, color);
  else drawLabel(context, label, x - LABEL_MARGIN, y, color, "right");
}
