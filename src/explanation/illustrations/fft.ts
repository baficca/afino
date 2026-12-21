// 04 · A spectrum whose tallest peak is the 2nd harmonic (220 Hz), not the note played (110 Hz).

import { withAlpha } from "../../ui/colors";
import {
  drawBottomRightLabel,
  drawLabel,
  fillPolygon,
  type Illustration,
  LABEL_MARGIN,
  OPEN_A_STRING_FREQUENCY,
  type Point,
  stepProgress,
  strokeLine,
} from "../illustration";

const PLAYED_NOTE_FREQUENCY = OPEN_A_STRING_FREQUENCY;
/** Peaks of the open A string: the note and its harmonics, with the 2nd the strongest. */
const SPECTRUM_PEAKS: readonly { frequency: number; height: number }[] = [
  { frequency: PLAYED_NOTE_FREQUENCY, height: 0.6 },
  { frequency: 2 * PLAYED_NOTE_FREQUENCY, height: 1 },
  { frequency: 3 * PLAYED_NOTE_FREQUENCY, height: 0.45 },
  { frequency: 4 * PLAYED_NOTE_FREQUENCY, height: 0.22 },
  { frequency: 5 * PLAYED_NOTE_FREQUENCY, height: 0.1 },
];
const TALLEST_PEAK_FREQUENCY = 2 * PLAYED_NOTE_FREQUENCY;
/** Highest frequency on the axis, and the curve's resolution, in Hz. */
const MAX_FREQUENCY = 700;
const FREQUENCY_STEP = 2;
/** How wide each peak is: the variance of its bell curve, in Hz². */
const PEAK_SPREAD = 60;
/** The axis sits this far above the bottom; the tallest peak reaches this far below the top. */
const AXIS_BOTTOM_MARGIN = 22;
const TALLEST_PEAK_TOP_MARGIN = 48;
const SIDE_MARGIN = 10;
const AREA_OPACITY = 0.1;
const CURVE_LINE_WIDTH = 1.3;
/** The peaks grow in, then the wrong answer is marked, then the right one. */
const GROW_DURATION = 1.2;
const TALLEST_PEAK_MARK_AT = 1.6;
const PLAYED_NOTE_MARK_AT = 2.8;
const MARK_FADE_IN = 0.5;
/** Tops of the two marker lines and the baselines of their labels. */
const TALLEST_PEAK_MARK_TOP = 30;
const TALLEST_PEAK_LABEL_Y = 26;
const PLAYED_NOTE_MARK_TOP = 46;
const PLAYED_NOTE_LABEL_Y = 44;
const MARK_DASH = [3, 3];

/** A bell curve centered on `center`, 1 at its top. */
function bell(frequency: number, center: number): number {
  return Math.exp(-((frequency - center) ** 2) / PEAK_SPREAD);
}

export const fftIllustration: Illustration = {
  // Ends when the played note's mark has faded in.
  duration: PLAYED_NOTE_MARK_AT + MARK_FADE_IN,
  draw({ context, width, height, colors, text, chartText, formatDecimal }, elapsedSeconds) {
    const axisY = height - AXIS_BOTTOM_MARGIN;
    const fullPeakHeight = axisY - TALLEST_PEAK_TOP_MARGIN;
    const xOfFrequency = (frequency: number) => SIDE_MARGIN + (frequency / MAX_FREQUENCY) * (width - 2 * SIDE_MARGIN);
    const grownAmount = stepProgress(elapsedSeconds, 0, GROW_DURATION);

    const curve: Point[] = [];
    for (let frequency = 0; frequency <= MAX_FREQUENCY; frequency += FREQUENCY_STEP) {
      const strength = SPECTRUM_PEAKS.reduce((sum, peak) => sum + peak.height * bell(frequency, peak.frequency), 0);
      curve.push([xOfFrequency(frequency), axisY - strength * fullPeakHeight * grownAmount]);
    }
    fillPolygon(
      context,
      [[xOfFrequency(0), axisY], ...curve, [xOfFrequency(MAX_FREQUENCY), axisY]],
      withAlpha(colors.foreground, AREA_OPACITY),
    );
    strokeLine(context, curve, colors.foreground, CURVE_LINE_WIDTH);
    strokeLine(
      context,
      [
        [xOfFrequency(0), axisY],
        [xOfFrequency(MAX_FREQUENCY), axisY],
      ],
      colors.border,
      1,
    );
    drawBottomRightLabel(context, chartText.frequencyAxis, width, height, colors.muted);

    const tallestPeakX = xOfFrequency(TALLEST_PEAK_FREQUENCY);
    context.globalAlpha = stepProgress(elapsedSeconds, TALLEST_PEAK_MARK_AT, MARK_FADE_IN);
    strokeLine(
      context,
      [
        [tallestPeakX, TALLEST_PEAK_MARK_TOP],
        [tallestPeakX, axisY],
      ],
      colors.muted,
      1,
      MARK_DASH,
    );
    const tallestPeakLabel = text.tallestPeakIsWrong(formatDecimal(TALLEST_PEAK_FREQUENCY, 0));
    drawLabel(context, tallestPeakLabel, tallestPeakX + LABEL_MARGIN, TALLEST_PEAK_LABEL_Y, colors.muted);

    const playedNoteX = xOfFrequency(PLAYED_NOTE_FREQUENCY);
    context.globalAlpha = stepProgress(elapsedSeconds, PLAYED_NOTE_MARK_AT, MARK_FADE_IN);
    strokeLine(
      context,
      [
        [playedNoteX, PLAYED_NOTE_MARK_TOP],
        [playedNoteX, axisY],
      ],
      colors.primary,
    );
    const playedNoteLabel = text.playedNote(formatDecimal(PLAYED_NOTE_FREQUENCY, 0));
    drawLabel(context, playedNoteLabel, playedNoteX + LABEL_MARGIN, PLAYED_NOTE_LABEL_Y, colors.primaryTint);
    context.globalAlpha = 1;
  },
};
