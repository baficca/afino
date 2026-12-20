// Shared look of the drawer's charts: label font, spacing, and helpers for
// text that has to stay inside the canvas.

/** Technical labels use Commit Mono, like Hz and cents elsewhere (spec §9). */
export const CHART_FONT = "11px 'Commit Mono', ui-monospace, monospace";
/** Height of one row of labels, in CSS pixels. */
export const LABEL_ROW_HEIGHT = 14;
/** Room kept at the bottom for the axis label. */
export const AXIS_LABEL_SPACE = 16;
/** Gap between a marker and its label, and between a label and the canvas edge. */
export const LABEL_GAP = 6;
/** Radius of the dot marking the chosen point on a curve. */
export const MARKER_RADIUS = 4;
/** Dash pattern for reference lines (threshold, repetitions), in CSS pixels: dash, gap. */
export const DASH_PATTERN = [4, 4];

/** Draws `label` just right of `x`, moved left when it would run past the right edge. */
export function drawLabelNear(context: CanvasRenderingContext2D, label: string, x: number, y: number, width: number) {
  const labelWidth = context.measureText(label).width;
  const rightmostX = width - labelWidth - LABEL_GAP;
  context.fillText(label, Math.max(LABEL_GAP, Math.min(x + LABEL_GAP, rightmostX)), y);
}

/** Draws an axis label in the bottom-right corner. */
export function drawAxisLabel(context: CanvasRenderingContext2D, label: string, width: number, height: number) {
  const labelWidth = context.measureText(label).width;
  context.fillText(label, width - labelWidth - LABEL_GAP, height - LABEL_GAP / 2);
}

/** A message in the middle of an empty chart. */
export function drawCenteredMessage(context: CanvasRenderingContext2D, message: string, width: number, height: number) {
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(message, width / 2, height / 2);
  context.textAlign = "start";
  context.textBaseline = "alphabetic";
}

/** A number formatter with a fixed count of decimals, in the page's language. */
export function decimalFormat(locale: string, fractionDigits: number): Intl.NumberFormat {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}
