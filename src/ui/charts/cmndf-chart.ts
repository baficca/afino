// YIN tab, second chart: the CMNDF (how different the wave is from itself
// shifted by each lag), the threshold, and the dip YIN chose. Where the curve
// first dips below the threshold, the wave repeats: that shift is the period.

import type { UiText } from "../../i18n/pt";
import type { PitchFrame } from "../../pitch/types";
import { fitCanvas } from "../canvas";
import { palette, withAlpha } from "../colors";
import {
  AXIS_LABEL_SPACE,
  CHART_FONT,
  DASH_PATTERN,
  decimalFormat,
  drawAxisLabel,
  drawCenteredMessage,
  drawLabelNear,
  LABEL_GAP,
  LABEL_ROW_HEIGHT,
  MARKER_RADIUS,
} from "./chart-style";
import { approach, createCurveAverager } from "./smoothing";

/** The x axis runs to this many times the period, so the chosen dip and the next one or two are visible. */
const PERIODS_SHOWN = 3.2;
/** Fewest lags shown, so a high note's curve isn't stretched across a handful of samples. */
const MIN_LAGS_SHOWN = 120;
/** Top of the y axis. The CMNDF hovers around 1 and can overshoot it where the wave is opposite to itself. */
const Y_AXIS_TOP = 1.6;
/** Room above the curve for the dip's label. */
const TOP_SPACE = LABEL_ROW_HEIGHT + LABEL_GAP;
const BELOW_THRESHOLD_OPACITY = 0.08;
/** Lags shorter than the highest note YIN looks for are skipped; they're drawn faded. */
const SKIPPED_LAGS_OPACITY = 0.06;
const CHOSEN_LAG_LINE_OPACITY = 0.6;
const CURVE_LINE_WIDTH = 1.5;
/** Each new reading counts for this share of the curve drawn; the rest is the readings before it. */
const CURVE_SMOOTHING = 0.35;
/** Each new reading moves the x axis this fraction of the way to its new range. */
const RANGE_SMOOTHING = 0.15;
/** Decimals of the frequency in the dip's label. */
const FREQUENCY_DECIMALS = 1;

export function createCmndfChart(canvas: HTMLCanvasElement, text: UiText) {
  const frequencyFormat = decimalFormat(text.locale, FREQUENCY_DECIMALS);
  const curveAverager = createCurveAverager(CURVE_SMOOTHING);
  /** Lags shown across the chart, or null before the first reading. */
  let lagsShown: number | null = null;

  return function draw(frame: PitchFrame | null) {
    const { context, width, height } = fitCanvas(canvas);
    const colors = palette();
    context.font = CHART_FONT;
    if (!frame) {
      curveAverager.reset();
      lagsShown = null;
      context.fillStyle = colors.muted;
      drawCenteredMessage(context, text.charts.notListening, width, height);
      return;
    }
    // The first frames after the drawer opens were analyzed before the request reached the engine.
    if (!frame.yin) return;

    const { minLag, threshold, period, followsString } = frame.yin;
    const normalizedDifference = curveAverager.add(frame.yin.normalizedDifference);
    const longestLag = normalizedDifference.length - 1;
    // Without a period, the range stays as it was instead of jumping to the whole curve.
    const targetLagsShown = period
      ? Math.min(longestLag, Math.max(MIN_LAGS_SHOWN, period * PERIODS_SHOWN))
      : (lagsShown ?? longestLag);
    lagsShown = lagsShown === null ? targetLagsShown : approach(lagsShown, targetLagsShown, RANGE_SMOOTHING);
    const shownLags = lagsShown;
    const bottomY = height - AXIS_LABEL_SPACE;
    const xOfLag = (lag: number) => (lag / shownLags) * width;
    const yOfValue = (value: number) => bottomY - (Math.min(value, Y_AXIS_TOP) / Y_AXIS_TOP) * (bottomY - TOP_SPACE);

    // Lags YIN doesn't examine.
    context.fillStyle = withAlpha(colors.foreground, SKIPPED_LAGS_OPACITY);
    context.fillRect(0, 0, xOfLag(minLag), bottomY);

    // The threshold, with the area below it tinted.
    const thresholdY = yOfValue(threshold);
    context.fillStyle = withAlpha(colors.primary, BELOW_THRESHOLD_OPACITY);
    context.fillRect(0, thresholdY, width, bottomY - thresholdY);
    context.strokeStyle = colors.primary;
    context.lineWidth = 1;
    context.setLineDash(DASH_PATTERN);
    context.beginPath();
    context.moveTo(0, thresholdY);
    context.lineTo(width, thresholdY);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = colors.primaryTint;
    const thresholdLabelWidth = context.measureText(text.charts.threshold).width;
    context.fillText(text.charts.threshold, width - thresholdLabelWidth - LABEL_GAP, thresholdY - LABEL_GAP);

    context.fillStyle = colors.muted;
    drawAxisLabel(context, text.charts.shift, width, height);

    // The curve, from lag 1 (lag 0 is 1 by definition).
    context.strokeStyle = colors.foreground;
    context.lineWidth = CURVE_LINE_WIDTH;
    context.lineJoin = "round";
    context.beginPath();
    const lastLagShown = Math.min(longestLag, Math.ceil(shownLags));
    for (let lag = 1; lag <= lastLagShown; lag++) {
      const x = xOfLag(lag);
      const y = yOfValue(normalizedDifference[lag] as number);
      if (lag === 1) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();

    if (!period) {
      context.fillStyle = colors.muted;
      context.fillText(text.charts.noDip, LABEL_GAP, LABEL_ROW_HEIGHT);
      return;
    }

    // The chosen dip: a line at its lag and a dot on the curve.
    const chosenX = xOfLag(period);
    context.strokeStyle = withAlpha(colors.primary, CHOSEN_LAG_LINE_OPACITY);
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(chosenX, TOP_SPACE);
    context.lineTo(chosenX, bottomY);
    context.stroke();
    context.fillStyle = colors.primary;
    context.beginPath();
    context.arc(chosenX, yOfValue(valueBetweenLags(normalizedDifference, period)), MARKER_RADIUS, 0, 2 * Math.PI);
    context.fill();

    const frequency = frequencyFormat.format(frame.sampleRate / period);
    const label = followsString ? text.charts.followingString(frequency) : text.charts.dip(frequency);
    context.fillStyle = colors.primaryTint;
    drawLabelNear(context, label, chosenX, LABEL_ROW_HEIGHT, width);
  };
}

/** The curve's value at a lag between two samples, by straight-line interpolation. */
function valueBetweenLags(values: Float32Array, lag: number): number {
  const lowerLag = Math.floor(lag);
  const fraction = lag - lowerLag;
  const lowerValue = values[lowerLag] as number;
  const upperValue = values[lowerLag + 1] ?? lowerValue;
  return lowerValue + (upperValue - lowerValue) * fraction;
}
