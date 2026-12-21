// 06 · The difference curve with the threshold: the 1st dip below it is the
// note, the 2nd is ignored. The curve is the real CMNDF from yin.ts, computed
// once on a synthetic guitar-like wave.

import { harmonicWave } from "../../dsp/test-signals";
import { createYinDetector } from "../../dsp/yin";
import { ENGINE } from "../../pitch/engine-settings";
import {
  drawBottomRightLabel,
  drawLabel,
  FULL_TURN,
  fillDot,
  GUITAR_HARMONIC_STRENGTHS,
  type Illustration,
  LABEL_FONT,
  LABEL_MARGIN,
  OPEN_A_STRING_FREQUENCY,
  type Point,
  stepProgress,
  strokeLine,
} from "../illustration";

/** The open A string is sampled slowly: the curve only needs a couple hundred points. */
const SAMPLE_RATE = 8000;
const BUFFER_SIZE = 1024;
/** Lags shown: a bit over two and a half periods, so the 2nd dip fits with room after it. */
const PERIODS_SHOWN = 2.6;
const PERIOD_IN_SAMPLES = SAMPLE_RATE / OPEN_A_STRING_FREQUENCY;
const LAGS_SHOWN = Math.round(PERIOD_IN_SAMPLES * PERIODS_SHOWN);
/** Values above this are clipped, so the dips take most of the height. */
const LARGEST_VALUE_SHOWN = 1.6;
const CURVE_TOP_MARGIN = 26;
const AXIS_BOTTOM_MARGIN = 22;
const SIDE_MARGIN = 10;
/** The curve is drawn from left to right in this many seconds. */
const DRAW_DURATION = 4;
const DIP_MARKER_RADIUS = 4.5;
const DIP_LABEL_ABOVE_CURVE = 10;
const THRESHOLD_LABEL_ABOVE_LINE = 6;
const THRESHOLD_DASH = [4, 4];
const CURVE_LINE_WIDTH = 1.6;

/** The CMNDF for lags 1…LAGS_SHOWN, computed once on first draw. */
let cachedCurve: Float64Array | null = null;
function normalizedDifferenceCurve(): Float64Array {
  if (cachedCurve) return cachedCurve;
  const detector = createYinDetector({
    bufferSize: BUFFER_SIZE,
    sampleRate: SAMPLE_RATE,
    // The longest lag examined is sampleRate / minFrequency: exactly the lags shown.
    minFrequency: SAMPLE_RATE / LAGS_SHOWN,
    maxFrequency: ENGINE.maxFrequency,
    threshold: ENGINE.yinThreshold,
    trackingThreshold: ENGINE.yinTrackingThreshold,
  });
  detector.analyze(harmonicWave(OPEN_A_STRING_FREQUENCY, [...GUITAR_HARMONIC_STRENGTHS], SAMPLE_RATE, BUFFER_SIZE));
  cachedCurve = detector.normalizedDifference.slice(0, LAGS_SHOWN + 1);
  return cachedCurve;
}

export const dipsIllustration: Illustration = {
  // Ends when the whole curve is drawn.
  duration: DRAW_DURATION,
  draw({ context, width, height, colors, text, chartText }, elapsedSeconds) {
    context.font = LABEL_FONT;
    const curve = normalizedDifferenceCurve();
    const axisY = height - AXIS_BOTTOM_MARGIN;
    const xOfLag = (lag: number) => SIDE_MARGIN + (lag / LAGS_SHOWN) * (width - 2 * SIDE_MARGIN);
    const yOfValue = (value: number) =>
      axisY - (Math.min(value, LARGEST_VALUE_SHOWN) / LARGEST_VALUE_SHOWN) * (axisY - CURVE_TOP_MARGIN);

    const thresholdY = yOfValue(ENGINE.yinThreshold);
    strokeLine(
      context,
      [
        [xOfLag(0), thresholdY],
        [xOfLag(LAGS_SHOWN), thresholdY],
      ],
      colors.primary,
      1,
      THRESHOLD_DASH,
    );
    const thresholdLabelY = thresholdY - THRESHOLD_LABEL_ABOVE_LINE;
    drawLabel(context, chartText.threshold, xOfLag(LAGS_SHOWN), thresholdLabelY, colors.primaryTint, "right");

    // Lag 0 is a trivial match the CMNDF defines away, so the curve starts at lag 1.
    const lastLagDrawn = Math.floor(stepProgress(elapsedSeconds, 0, DRAW_DURATION) * LAGS_SHOWN);
    const points: Point[] = [];
    for (let lag = 1; lag <= lastLagDrawn; lag++) points.push([xOfLag(lag), yOfValue(curve[lag] as number)]);
    strokeLine(context, points, colors.foreground, CURVE_LINE_WIDTH);

    // Each dip's label is centered over it, except that on a narrow canvas the
    // second one moves right, just enough to clear the first.
    const dipLabelY = CURVE_TOP_MARGIN - DIP_LABEL_ABOVE_CURVE;
    const firstDipLag = Math.round(PERIOD_IN_SAMPLES);
    const secondDipLag = Math.round(2 * PERIOD_IN_SAMPLES);
    const firstDipX = xOfLag(firstDipLag);
    const firstLabelLeft = Math.max(LABEL_MARGIN, firstDipX - context.measureText(text.firstDip).width / 2);
    const firstLabelRight = firstLabelLeft + context.measureText(text.firstDip).width;
    const secondDipX = xOfLag(secondDipLag);
    const secondLabelLeft = Math.max(
      firstLabelRight + LABEL_MARGIN,
      secondDipX - context.measureText(text.secondDip).width / 2,
    );

    if (lastLagDrawn > firstDipLag) {
      fillDot(context, firstDipX, yOfValue(curve[firstDipLag] as number), DIP_MARKER_RADIUS, colors.primary);
      drawLabel(context, text.firstDip, firstLabelLeft, dipLabelY, colors.primaryTint);
    }
    if (lastLagDrawn > secondDipLag) {
      context.strokeStyle = colors.muted;
      context.beginPath();
      context.arc(secondDipX, yOfValue(curve[secondDipLag] as number), DIP_MARKER_RADIUS, 0, FULL_TURN);
      context.stroke();
      drawLabel(context, text.secondDip, secondLabelLeft, dipLabelY, colors.muted);
    }
    drawBottomRightLabel(context, chartText.shift, width, height, colors.muted);
  },
};
