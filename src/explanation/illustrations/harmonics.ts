// 03 · The fundamental, the 2nd, and the 3rd harmonics add up to the real sound.

import {
  drawLabel,
  FULL_TURN,
  GUITAR_HARMONIC_STRENGTHS,
  type Illustration,
  OPEN_A_STRING_FREQUENCY,
  stepProgress,
  strokeLine,
  tracePoints,
} from "../illustration";

/** The open A string, as in the copy. */
const FUNDAMENTAL_FREQUENCY = OPEN_A_STRING_FREQUENCY;
/** Labels on the left, waves on the right of this column. */
const LABEL_COLUMN_WIDTH = 160;
/** Each harmonic's row, as a fraction of the canvas height, and the gap between rows. */
const ROW_HEIGHT_FRACTION = 0.16;
const ROW_GAP = 6;
const FIRST_ROW_TOP = 18;
/** Cycles of the fundamental shown in each row. */
const CYCLES_SHOWN = 2;
/** Each harmonic fades in after the previous one. */
const FIRST_HARMONIC_START = 0.4;
const HARMONIC_INTERVAL = 1.1;
const HARMONIC_FADE_IN = 0.8;
/** A harmonic not yet added is drawn faintly. */
const PENDING_OPACITY = 0.25;
/** The sum sits this many rows from the bottom; the separator, a bit above it. */
const SUM_ROW_FROM_BOTTOM = 1.15;
const SEPARATOR_ABOVE_SUM = 1.25;
/** The sum is drawn at this scale of a row's height, so it fits even at its loudest. */
const SUM_SCALE = 0.55;
/** A label's baseline sits this far below its row's middle, to look centered. */
const LABEL_BASELINE_SHIFT = 4;
const HARMONIC_LINE_WIDTH = 1.2;
const SUM_LINE_WIDTH = 2;
const POINT_SPACING = 2;

export const harmonicsIllustration: Illustration = {
  // Ends when the last harmonic has faded in.
  duration: FIRST_HARMONIC_START + (GUITAR_HARMONIC_STRENGTHS.length - 1) * HARMONIC_INTERVAL + HARMONIC_FADE_IN,
  draw({ context, width, height, colors, text, formatDecimal }, elapsedSeconds) {
    const rowHeight = height * ROW_HEIGHT_FRACTION;
    const waveWidth = width - LABEL_COLUMN_WIDTH;
    const phaseAt = (x: number) => ((x - LABEL_COLUMN_WIDTH) / waveWidth) * FULL_TURN * CYCLES_SHOWN;
    const addedAmounts = GUITAR_HARMONIC_STRENGTHS.map((_, index) =>
      stepProgress(elapsedSeconds, FIRST_HARMONIC_START + index * HARMONIC_INTERVAL, HARMONIC_FADE_IN),
    );

    GUITAR_HARMONIC_STRENGTHS.forEach((strength, index) => {
      const harmonicNumber = index + 1;
      const rowMiddleY = FIRST_ROW_TOP + rowHeight / 2 + index * (rowHeight + ROW_GAP);
      const harmonicY = (x: number) => rowMiddleY - (rowHeight / 2) * strength * Math.sin(harmonicNumber * phaseAt(x));
      context.globalAlpha = PENDING_OPACITY + (1 - PENDING_OPACITY) * (addedAmounts[index] as number);
      strokeLine(
        context,
        tracePoints(LABEL_COLUMN_WIDTH, width, POINT_SPACING, harmonicY),
        colors.foreground,
        HARMONIC_LINE_WIDTH,
      );
      const frequency = formatDecimal(FUNDAMENTAL_FREQUENCY * harmonicNumber, 0);
      const label = harmonicNumber === 1 ? text.fundamental(frequency) : text.harmonic(harmonicNumber, frequency);
      drawLabel(context, label, 0, rowMiddleY + LABEL_BASELINE_SHIFT, colors.muted);
      context.globalAlpha = 1;
    });

    const sumMiddleY = height - rowHeight * SUM_ROW_FROM_BOTTOM;
    const separatorY = sumMiddleY - rowHeight * SEPARATOR_ABOVE_SUM;
    strokeLine(
      context,
      [
        [0, separatorY],
        [width, separatorY],
      ],
      colors.border,
      1,
    );
    const sumY = (x: number) => {
      let sum = 0;
      GUITAR_HARMONIC_STRENGTHS.forEach((strength, index) => {
        const harmonicNumber = index + 1;
        sum += (addedAmounts[index] as number) * strength * Math.sin(harmonicNumber * phaseAt(x));
      });
      return sumMiddleY - sum * rowHeight * SUM_SCALE;
    };
    strokeLine(context, tracePoints(LABEL_COLUMN_WIDTH, width, POINT_SPACING, sumY), colors.primary, SUM_LINE_WIDTH);
    drawLabel(context, text.realSound, 0, sumMiddleY + LABEL_BASELINE_SHIFT, colors.primaryTint);
  },
};
