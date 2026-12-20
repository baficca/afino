// "Compare with FFT" tab: the window's spectrum with two markers, the
// tallest peak (what a naive FFT tuner would answer) and YIN's frequency.
// On a low string the tallest peak is often the 2nd harmonic, an octave
// above the note.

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
} from "./chart-style";
import { approach, createCurveAverager, createScaleFollower } from "./smoothing";

/** The x axis runs to this many times the note's frequency, so the fundamental and several harmonics show. */
const HARMONICS_SHOWN = 6;
/** Narrowest x axis, in Hz, so a high note's peaks don't spread across the whole chart. */
const MIN_FREQUENCY_SHOWN = 300;
/**
 * Each frame the x axis moves this fraction of the way to its new range, so
 * it glides instead of jumping as the reading wobbles.
 */
const RANGE_SMOOTHING = 0.15;
/** Each new reading counts for this share of the spectrum drawn; the rest is the readings before it. */
const CURVE_SMOOTHING = 0.35;
/** How fast the vertical scale follows the tallest peak: at once when louder, slowly when quieter. */
const SCALE_GROW = 0.5;
const SCALE_SHRINK = 0.05;
/** The tallest visible peak reaches the top, but noise is never scaled above this magnitude. */
const QUIETEST_SCALED_MAGNITUDE = 0.002;
/** Two rows of labels above the spectrum: YIN on the first, the FFT peak on the second. */
const LABEL_ROWS = 2;
const TOP_SPACE = LABEL_ROWS * LABEL_ROW_HEIGHT + LABEL_GAP;
const FILL_OPACITY = 0.12;
const SPECTRUM_LINE_WIDTH = 1.2;
const MARKER_LINE_WIDTH = 1.5;
/** Decimals of the frequencies in the labels. */
const FREQUENCY_DECIMALS = 1;

export function createSpectrumChart(canvas: HTMLCanvasElement, text: UiText) {
  const frequencyFormat = decimalFormat(text.locale, FREQUENCY_DECIMALS);
  /** Current right end of the x axis, in Hz, or null before the first spectrum. */
  let frequencyShown: number | null = null;
  const curveAverager = createCurveAverager(CURVE_SMOOTHING);
  const magnitudeScale = createScaleFollower(SCALE_GROW, SCALE_SHRINK);

  return function draw(frame: PitchFrame | null) {
    const { context, width, height } = fitCanvas(canvas);
    const colors = palette();
    context.font = CHART_FONT;
    if (!frame) {
      frequencyShown = null;
      curveAverager.reset();
      magnitudeScale.reset();
      context.fillStyle = colors.muted;
      drawCenteredMessage(context, text.charts.notListening, width, height);
      return;
    }
    // The first frames after the tab opens were analyzed before the request reached the engine.
    if (!frame.spectrum) return;

    const { binWidth, tallestPeak } = frame.spectrum;
    const magnitudes = curveAverager.add(frame.spectrum.magnitudes);
    const yinFrequency = frame.frequency;
    const highestFrequency = (magnitudes.length - 1) * binWidth;
    // Without a note, the range stays as it was instead of following the noise.
    const targetFrequencyShown = yinFrequency
      ? Math.min(highestFrequency, Math.max(MIN_FREQUENCY_SHOWN, yinFrequency * HARMONICS_SHOWN))
      : (frequencyShown ?? highestFrequency);
    frequencyShown =
      frequencyShown === null ? targetFrequencyShown : approach(frequencyShown, targetFrequencyShown, RANGE_SMOOTHING);

    const lastBinShown = Math.min(magnitudes.length - 1, Math.ceil(frequencyShown / binWidth));
    let tallestMagnitude = QUIETEST_SCALED_MAGNITUDE;
    for (let bin = 1; bin <= lastBinShown; bin++) {
      tallestMagnitude = Math.max(tallestMagnitude, magnitudes[bin] as number);
    }
    const tallestVisibleMagnitude = magnitudeScale.follow(tallestMagnitude);

    const bottomY = height - AXIS_LABEL_SPACE;
    const shownFrequency = frequencyShown;
    const xOfFrequency = (frequency: number) => (frequency / shownFrequency) * width;
    const yOfMagnitude = (magnitude: number) => bottomY - (magnitude / tallestVisibleMagnitude) * (bottomY - TOP_SPACE);

    // The spectrum, filled down to the baseline.
    context.beginPath();
    context.moveTo(0, bottomY);
    for (let bin = 0; bin <= lastBinShown; bin++) {
      context.lineTo(xOfFrequency(bin * binWidth), yOfMagnitude(magnitudes[bin] as number));
    }
    context.lineTo(xOfFrequency(lastBinShown * binWidth), bottomY);
    context.fillStyle = withAlpha(colors.foreground, FILL_OPACITY);
    context.fill();
    context.strokeStyle = colors.foreground;
    context.lineWidth = SPECTRUM_LINE_WIDTH;
    context.lineJoin = "round";
    context.stroke();

    context.fillStyle = colors.muted;
    drawAxisLabel(context, text.charts.frequencyAxis, width, height);

    // Noise always has a tallest peak, but it hops around and means nothing: markers only for a note.
    if (!yinFrequency) {
      context.fillStyle = colors.muted;
      context.fillText(text.charts.noNote, LABEL_GAP, LABEL_ROW_HEIGHT);
      return;
    }

    /** A vertical line from its label row down to the baseline. */
    const drawMarker = (frequency: number, color: string, label: string, row: number, dashed: boolean) => {
      const x = xOfFrequency(frequency);
      const labelY = (row + 1) * LABEL_ROW_HEIGHT;
      context.strokeStyle = color;
      context.lineWidth = MARKER_LINE_WIDTH;
      context.setLineDash(dashed ? DASH_PATTERN : []);
      context.beginPath();
      context.moveTo(x, labelY + LABEL_GAP / 2);
      context.lineTo(x, bottomY);
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = color;
      drawLabelNear(context, label, x, labelY, width);
    };

    if (tallestPeak) {
      drawMarker(tallestPeak, colors.muted, text.charts.tallestPeak(frequencyFormat.format(tallestPeak)), 1, true);
    }
    if (yinFrequency) {
      drawMarker(
        yinFrequency,
        colors.primary,
        text.charts.yinFrequency(frequencyFormat.format(yinFrequency)),
        0,
        false,
      );
    }
  };
}
