// 02 · A cursor marks the measured points; the curve fades and only the points remain.

import { withAlpha } from "../../ui/colors";
import {
  drawLabel,
  FULL_TURN,
  fillDot,
  type Illustration,
  LABEL_MARGIN,
  STEM_OPACITY,
  stepProgress,
  strokeLine,
  TOP_LABEL_BASELINE,
  tracePoints,
} from "../illustration";

/** Cycles of the wave across the canvas. */
const CYCLES_ACROSS = 2.5;
/** The wave's peak, as a fraction of the canvas height from the middle. */
const PEAK_HEIGHT = 0.29;
/** Distance between two measurements, in px, and where the first one sits. */
const MEASUREMENT_SPACING = 14;
const FIRST_MEASUREMENT_X = 7;
const MEASUREMENT_RADIUS = 3;
const ZERO_LINE_OPACITY = 0.3;
/** The cursor sweeps the canvas in this many seconds… */
const SCAN_DURATION = 3;
/** …then the curve fades to this opacity, leaving only the dots. */
const FADE_START = 3.5;
const FADE_DURATION = 1;
const FADED_CURVE_OPACITY = 0.15;
/** The caption switches to "the tuner only sees these dots". */
const SECOND_CAPTION_AFTER = 4;
const CURSOR_MARGIN = 8;
const POINT_SPACING = 2;

export const samplesIllustration: Illustration = {
  // Ends when the curve has faded, leaving only the dots.
  duration: FADE_START + FADE_DURATION,
  draw({ context, width, height, colors, text }, elapsedSeconds) {
    const middleY = height / 2;
    const peak = height * PEAK_HEIGHT;
    const waveY = (x: number) => middleY - peak * Math.sin((x / width) * FULL_TURN * CYCLES_ACROSS);

    const fadeProgress = stepProgress(elapsedSeconds, FADE_START, FADE_DURATION);
    context.globalAlpha = 1 - fadeProgress * (1 - FADED_CURVE_OPACITY);
    strokeLine(context, tracePoints(0, width, POINT_SPACING, waveY), colors.border);
    context.globalAlpha = 1;

    const cursorX = stepProgress(elapsedSeconds, 0, SCAN_DURATION) * width;
    for (let x = FIRST_MEASUREMENT_X; x < cursorX; x += MEASUREMENT_SPACING) {
      strokeLine(
        context,
        [
          [x, middleY],
          [x, waveY(x)],
        ],
        withAlpha(colors.primary, STEM_OPACITY),
        1,
      );
      fillDot(context, x, waveY(x), MEASUREMENT_RADIUS, colors.primary);
    }
    strokeLine(
      context,
      [
        [0, middleY],
        [width, middleY],
      ],
      withAlpha(colors.muted, ZERO_LINE_OPACITY),
      1,
    );
    if (elapsedSeconds < SCAN_DURATION) {
      strokeLine(
        context,
        [
          [cursorX, CURSOR_MARGIN],
          [cursorX, height - CURSOR_MARGIN],
        ],
        colors.primaryTint,
        1,
      );
    }

    const caption = elapsedSeconds > SECOND_CAPTION_AFTER ? text.onlyTheseDots : text.eachDotIsAMeasurement;
    drawLabel(context, caption, LABEL_MARGIN, TOP_LABEL_BASELINE, colors.primaryTint);
  },
};
