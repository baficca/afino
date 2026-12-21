// 07 · Measurements near the dip, and the smooth curve through the lowest
// three finding the true bottom between two of them.

import { withAlpha } from "../../ui/colors";
import {
  drawLabel,
  drawLabelBeside,
  fillDot,
  type Illustration,
  LABEL_MARGIN,
  type Point,
  STEM_OPACITY,
  stepProgress,
  strokeLine,
  TOP_LABEL_BASELINE,
} from "../illustration";

/** The measurements, numbered 0…LAST_MEASUREMENT along the shift axis. */
const LAST_MEASUREMENT = 7;
/** The dip being measured: its true bottom sits between measurements 3 and 4. */
const TRUE_BOTTOM_POSITION = 3.38;
const BOTTOM_VALUE = 0.12;
const DIP_CURVATURE = 0.11;
/** Values up to this fill the canvas height. */
const LARGEST_VALUE_SHOWN = 1.4;
const SIDE_MARGIN = 30;
const TOP_MARGIN = 30;
const AXIS_BOTTOM_MARGIN = 24;
const MEASUREMENT_RADIUS = 3.5;
const LOWEST_MEASUREMENT_RADIUS = 5;
/** The story: the lowest measurement, its neighbors, the curve through them, the bottom. */
const LOWEST_AT = 0.8;
const NEIGHBORS_AT = 1.6;
const CURVE_AT = 2.4;
const CURVE_DRAW_DURATION = 1.2;
const BOTTOM_AT = 3.8;
/** The fitted curve is drawn this many measurements to each side of its bottom. */
const CURVE_REACH = 1.8;
const CURVE_STEP = 0.05;
const CURVE_LINE_WIDTH = 1.8;
const BOTTOM_LABEL_Y = 40;
const BOTTOM_DASH = [3, 3];

/** The dip being measured, as a function of the shift. */
function dipValue(position: number): number {
  return BOTTOM_VALUE + DIP_CURVATURE * (position - TRUE_BOTTOM_POSITION) ** 2;
}

/**
 * The parabola through the lowest measurement and its two neighbours, as
 * YIN fits it: offsets are counted from the lowest one, so the neighbours
 * sit at −1 and +1.
 */
function fitParabola(left: number, center: number, right: number) {
  const slope = (right - left) / 2;
  const curvature = (left - 2 * center + right) / 2;
  const bottomOffset = -slope / (2 * curvature);
  const valueAt = (offset: number) => center + slope * offset + curvature * offset ** 2;
  return { bottomOffset, valueAt };
}

export const parabolaIllustration: Illustration = {
  // Ends when the true bottom is marked.
  duration: BOTTOM_AT,
  draw({ context, width, height, colors, text }, elapsedSeconds) {
    const axisY = height - AXIS_BOTTOM_MARGIN;
    const xOfPosition = (position: number) => SIDE_MARGIN + (position / LAST_MEASUREMENT) * (width - 2 * SIDE_MARGIN);
    const yOfValue = (value: number) => axisY - (value / LARGEST_VALUE_SHOWN) * (axisY - TOP_MARGIN);

    const measurements = Array.from({ length: LAST_MEASUREMENT + 1 }, (_, position) => dipValue(position));
    const lowestPosition = measurements.indexOf(Math.min(...measurements));
    const showsLowest = elapsedSeconds > LOWEST_AT;
    const showsNeighbors = elapsedSeconds > NEIGHBORS_AT;

    measurements.forEach((value, position) => {
      const isLowest = position === lowestPosition;
      const isNeighbor = Math.abs(position - lowestPosition) === 1;
      const isHighlighted = (showsLowest && isLowest) || (showsNeighbors && isNeighbor);
      const x = xOfPosition(position);
      strokeLine(
        context,
        [
          [x, axisY],
          [x, yOfValue(value)],
        ],
        withAlpha(colors.muted, STEM_OPACITY),
        1,
      );
      const radius = showsLowest && isLowest ? LOWEST_MEASUREMENT_RADIUS : MEASUREMENT_RADIUS;
      fillDot(context, x, yOfValue(value), radius, isHighlighted ? colors.primary : colors.foreground);
    });

    const caption = showsNeighbors
      ? text.andItsNeighbors
      : showsLowest
        ? text.lowestMeasurement
        : text.measurementsNearDip;
    drawLabel(context, caption, LABEL_MARGIN, TOP_LABEL_BASELINE, colors.primaryTint);

    const parabola = fitParabola(
      measurements[lowestPosition - 1] as number,
      measurements[lowestPosition] as number,
      measurements[lowestPosition + 1] as number,
    );
    const bottomPosition = lowestPosition + parabola.bottomOffset;
    const drawnAmount = stepProgress(elapsedSeconds, CURVE_AT, CURVE_DRAW_DURATION);
    if (drawnAmount > 0) {
      const curveStart = bottomPosition - CURVE_REACH;
      const curveEnd = curveStart + 2 * CURVE_REACH * drawnAmount;
      const curve: Point[] = [];
      for (let position = curveStart; position <= curveEnd; position += CURVE_STEP) {
        curve.push([xOfPosition(position), yOfValue(parabola.valueAt(position - lowestPosition))]);
      }
      strokeLine(context, curve, colors.primary, CURVE_LINE_WIDTH);
    }

    // At or after: the final frame is drawn at exactly BOTTOM_AT, and must show it.
    if (elapsedSeconds >= BOTTOM_AT) {
      const bottomX = xOfPosition(bottomPosition);
      strokeLine(
        context,
        [
          [bottomX, TOP_MARGIN],
          [bottomX, axisY],
        ],
        colors.primaryTint,
        1,
        BOTTOM_DASH,
      );
      drawLabelBeside(context, text.trueBottom, bottomX, BOTTOM_LABEL_Y, colors.primaryTint, width);
    }
    strokeLine(
      context,
      [
        [0, axisY],
        [width, axisY],
      ],
      colors.border,
      1,
    );
  },
};
