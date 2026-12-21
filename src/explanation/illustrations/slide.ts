// 05 · A copy slides over the wave, with the difference shaded, until it lines up.

import { withAlpha } from "../../ui/colors";
import {
  drawBottomRightLabel,
  drawLabel,
  FULL_TURN,
  fillPolygon,
  guitarWave,
  type Illustration,
  LABEL_MARGIN,
  OPEN_A_STRING_FREQUENCY,
  type Point,
  stepProgress,
  strokeLine,
  TOP_LABEL_BASELINE,
} from "../illustration";

/** The open A string: one cycle lasts 1000 / 110 ≈ 9.09 ms. */
const MILLISECONDS_PER_SECOND = 1000;
const CYCLE_DURATION_MS = MILLISECONDS_PER_SECOND / OPEN_A_STRING_FREQUENCY;
/** Cycles of the wave across the canvas. */
const CYCLES_ACROSS = 3.4;
/** The wave's height, as a fraction of the canvas height, and how far below the middle it sits. */
const WAVE_HEIGHT_FRACTION = 0.2;
const WAVE_CENTER_OFFSET = 6;
/** The copy slides one cycle, rests there lined up, then slides on to the second cycle. */
const FIRST_SLIDE_DURATION = 3;
const REST_DURATION = 1.5;
const SECOND_SLIDE_DURATION = 2.5;
const SECOND_SLIDE_START = FIRST_SLIDE_DURATION + REST_DURATION;
/** Within this fraction of a cycle from a whole number of cycles, the copy counts as lined up. */
const LINED_UP_TOLERANCE = 0.02;
const DIFFERENCE_OPACITY = 0.14;
const COPY_DASH = [5, 3];
const POINT_SPACING = 2;

export const slideIllustration: Illustration = {
  duration: SECOND_SLIDE_START + SECOND_SLIDE_DURATION,
  draw({ context, width, height, colors, text, formatDecimal }, elapsedSeconds) {
    const middleY = height / 2 + WAVE_CENTER_OFFSET;
    const cycleWidth = width / CYCLES_ACROSS;
    const waveHeight = height * WAVE_HEIGHT_FRACTION;
    const waveY = (x: number) => middleY - waveHeight * guitarWave((x / cycleWidth) * FULL_TURN);

    const cyclesShifted =
      stepProgress(elapsedSeconds, 0, FIRST_SLIDE_DURATION) +
      stepProgress(elapsedSeconds, SECOND_SLIDE_START, SECOND_SLIDE_DURATION);
    const shiftWidth = cyclesShifted * cycleWidth;

    const wave: Point[] = [];
    const shiftedCopy: Point[] = [];
    for (let x = 0; x <= width; x += POINT_SPACING) {
      wave.push([x, waveY(x)]);
      shiftedCopy.push([x, waveY(x + shiftWidth)]);
    }

    // The difference between the two: a band between the curves, one sliver per step.
    const differenceColor = withAlpha(colors.primary, DIFFERENCE_OPACITY);
    for (let index = 0; index < wave.length - 1; index++) {
      const [waveX, waveYNow] = wave[index] as Point;
      const [nextX, nextWaveY] = wave[index + 1] as Point;
      const copyY = (shiftedCopy[index] as Point)[1];
      const nextCopyY = (shiftedCopy[index + 1] as Point)[1];
      fillPolygon(
        context,
        [
          [waveX, waveYNow],
          [nextX, nextWaveY],
          [nextX, nextCopyY],
          [waveX, copyY],
        ],
        differenceColor,
      );
    }
    strokeLine(context, wave, colors.foreground);
    strokeLine(context, shiftedCopy, colors.primary, undefined, COPY_DASH);

    const distanceToWholeCycle = Math.abs(cyclesShifted - Math.round(cyclesShifted));
    const isLinedUp = cyclesShifted > LINED_UP_TOLERANCE && distanceToWholeCycle < LINED_UP_TOLERANCE;
    const shiftLabel = text.shiftOf(formatDecimal(cyclesShifted * CYCLE_DURATION_MS, 1));
    drawLabel(context, shiftLabel, LABEL_MARGIN, TOP_LABEL_BASELINE, colors.primaryTint);
    const status = isLinedUp ? text.linedUp : text.shadedIsDifference;
    const statusColor = isLinedUp ? colors.primaryTint : colors.muted;
    // Along the bottom edge, so the two labels don't collide on a narrow phone.
    drawBottomRightLabel(context, status, width, height, statusColor);
  },
};
