// 01 · The string vibrates, and the motion of its middle, followed over time, draws a wave.

import {
  drawBottomRightLabel,
  drawLabel,
  FULL_TURN,
  type Illustration,
  LABEL_MARGIN,
  type Point,
  strokeLine,
} from "../illustration";

/** Room above and below the string, where its two ends are fixed. */
const STRING_END_MARGIN = 20;
const STRING_X = 48;
/** How far the middle of the string swings to each side, in px. */
const STRING_SWING = 16;
/** Vibrations per second, slowed down enough to follow with the eye. */
const VIBRATION_FREQUENCY = 0.9;
/** The wave is drawn from here to the right… */
const TRACE_START_X = 110;
/** …moving right at this speed, in px per second, like a paper strip under a pen. */
const TRACE_SPEED = 90;
/** The trace is drawn taller than the swing, so the wave reads clearly. */
const TRACE_SCALE = 2.2;
/**
 * Seconds for the trace to reach the right edge of the widest canvas (the
 * 640 px text column), starting at TRACE_START_X and moving at TRACE_SPEED.
 */
const TRACE_CROSSING_DURATION = 6;
/** The "1 cycle" bracket appears once a full cycle has been drawn, plus a beat. */
const CYCLE_BRACKET_AFTER = 2.5;
const CYCLE_BRACKET_Y = 18;
const CYCLE_LABEL_Y = 13;
/** The bridge and nut at the ends of the string. */
const STRING_END_WIDTH = 16;
const STRING_END_THICKNESS = 2;
const STRING_LINE_WIDTH = 2;
const POINT_SPACING = 3;
const GUIDE_DASH = [2, 3];

export const stringIllustration: Illustration = {
  // The string never stops; the play ends once the wave has crossed the widest canvas.
  duration: TRACE_CROSSING_DURATION,
  draw({ context, width, height, colors, text }, elapsedSeconds) {
    const topY = STRING_END_MARGIN;
    const bottomY = height - STRING_END_MARGIN;
    const stringLength = bottomY - topY;
    const middleY = height / 2;
    const swingAt = (time: number) => Math.sin(FULL_TURN * VIBRATION_FREQUENCY * time);

    // The string bends most in the middle and not at all at its fixed ends.
    const currentSwing = swingAt(elapsedSeconds);
    const stringPoints: Point[] = [];
    for (let y = topY; y <= bottomY; y += POINT_SPACING) {
      const bendAlongString = Math.sin((Math.PI * (y - topY)) / stringLength);
      stringPoints.push([STRING_X + STRING_SWING * bendAlongString * currentSwing, y]);
    }
    strokeLine(context, stringPoints, colors.foreground, STRING_LINE_WIDTH);
    context.fillStyle = colors.muted;
    const endLeftX = STRING_X - STRING_END_WIDTH / 2;
    context.fillRect(endLeftX, topY - STRING_END_THICKNESS, STRING_END_WIDTH, STRING_END_THICKNESS);
    context.fillRect(endLeftX, bottomY, STRING_END_WIDTH, STRING_END_THICKNESS);

    // A dotted guide from the middle of the string to the pen.
    const middleOfStringX = STRING_X + STRING_SWING * currentSwing;
    strokeLine(
      context,
      [
        [middleOfStringX, middleY],
        [TRACE_START_X, middleY],
      ],
      colors.border,
      1,
      GUIDE_DASH,
    );

    // Each point of the trace is where the middle of the string was some time ago.
    const tracePoints: Point[] = [];
    for (let x = TRACE_START_X; x < width - LABEL_MARGIN; x++) {
      const secondsAgo = (x - TRACE_START_X) / TRACE_SPEED;
      if (secondsAgo > elapsedSeconds) break;
      tracePoints.push([x, middleY - STRING_SWING * TRACE_SCALE * swingAt(elapsedSeconds - secondsAgo)]);
    }
    strokeLine(context, tracePoints, colors.primary, STRING_LINE_WIDTH);

    if (elapsedSeconds > CYCLE_BRACKET_AFTER) {
      const cycleWidth = TRACE_SPEED / VIBRATION_FREQUENCY;
      const cycleEndX = TRACE_START_X + cycleWidth;
      strokeLine(
        context,
        [
          [TRACE_START_X, CYCLE_BRACKET_Y],
          [cycleEndX, CYCLE_BRACKET_Y],
        ],
        colors.primaryTint,
        1,
      );
      drawLabel(context, text.oneCycle, TRACE_START_X + cycleWidth / 2, CYCLE_LABEL_Y, colors.primaryTint, "center");
    }
    drawBottomRightLabel(context, text.time, width, height, colors.muted);
  },
};
