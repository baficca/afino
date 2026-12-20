// YIN tab, first chart: the analysis window's waveform with the detected
// period shaded and its repetitions marked, so the period is something you
// can see in the wave.

import type { UiText } from "../../i18n/pt";
import type { PitchFrame } from "../../pitch/types";
import { fitCanvas } from "../canvas";
import { palette, withAlpha } from "../colors";
import {
  CHART_FONT,
  DASH_PATTERN,
  decimalFormat,
  drawCenteredMessage,
  LABEL_GAP,
  LABEL_ROW_HEIGHT,
} from "./chart-style";
import { approach, createScaleFollower } from "./smoothing";

/** How many periods are shown when the period is known. */
const PERIODS_SHOWN = 3;
/** Shortest stretch shown, in ms, so a high note doesn't fill the chart with cycles' worth of a few samples. */
const MIN_VISIBLE_MS = 5;
/** Stretch shown when there's no period, in ms. */
const DEFAULT_VISIBLE_MS = 20;
/** The wave is scaled to its peak, but never by more than this level allows, so silence stays flat. */
const QUIETEST_SCALED_LEVEL = 0.02;
/** The peak reaches this fraction of half the chart's height. */
const PEAK_HEIGHT = 0.8;
const SHADED_PERIOD_OPACITY = 0.12;
const WAVE_LINE_WIDTH = 1.5;
const MILLISECONDS_PER_SECOND = 1000;
/** Each new reading moves the visible stretch this fraction of the way to its new length. */
const SPAN_SMOOTHING = 0.15;
/** How fast the vertical scale follows the wave's peak: at once when louder, slowly when quieter. */
const SCALE_GROW = 0.5;
const SCALE_SHRINK = 0.05;
/** Milliseconds in the period label. */
const PERIOD_MS_DECIMALS = 2;

export function createPeriodChart(canvas: HTMLCanvasElement, text: UiText) {
  const millisecondsFormat = decimalFormat(text.locale, PERIOD_MS_DECIMALS);
  /** Samples shown across the chart, or null before the first reading. */
  let spanShown: number | null = null;
  const peakScale = createScaleFollower(SCALE_GROW, SCALE_SHRINK);

  return function draw(frame: PitchFrame | null) {
    const { context, width, height } = fitCanvas(canvas);
    const colors = palette();
    context.font = CHART_FONT;
    if (!frame) {
      spanShown = null;
      peakScale.reset();
      context.fillStyle = colors.muted;
      drawCenteredMessage(context, text.charts.notListening, width, height);
      return;
    }

    const { samples, sampleRate } = frame;
    const period = frame.yin?.period ?? null;
    const samplesPerMillisecond = sampleRate / MILLISECONDS_PER_SECOND;
    // Without a period, the stretch shown stays as it was instead of jumping.
    const targetSpan = period
      ? Math.max(period * PERIODS_SHOWN, MIN_VISIBLE_MS * samplesPerMillisecond)
      : (spanShown ?? DEFAULT_VISIBLE_MS * samplesPerMillisecond);
    spanShown = spanShown === null ? targetSpan : approach(spanShown, targetSpan, SPAN_SMOOTHING);
    // Half the window at most, so there's room to start at a zero crossing.
    const visibleSamples = Math.round(Math.min(spanShown, samples.length / 2));
    const firstSample = findSteadyStart(samples, samples.length - visibleSamples, period);
    const xOfSampleOffset = (offset: number) => (offset / visibleSamples) * width;

    // The detected period, shaded, and dashed lines where the wave repeats.
    if (period) {
      const periodWidth = xOfSampleOffset(period);
      context.fillStyle = withAlpha(colors.primary, SHADED_PERIOD_OPACITY);
      context.fillRect(0, 0, periodWidth, height);
      context.strokeStyle = colors.primary;
      context.lineWidth = 1;
      context.setLineDash(DASH_PATTERN);
      context.beginPath();
      for (let x = periodWidth; x < width; x += periodWidth) {
        context.moveTo(x, 0);
        context.lineTo(x, height);
      }
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = colors.primaryTint;
      const periodMilliseconds = period / samplesPerMillisecond;
      context.fillText(
        text.charts.onePeriod(millisecondsFormat.format(periodMilliseconds)),
        LABEL_GAP,
        LABEL_ROW_HEIGHT,
      );
    }

    let wavePeak = QUIETEST_SCALED_LEVEL;
    for (let index = firstSample; index < firstSample + visibleSamples; index++) {
      wavePeak = Math.max(wavePeak, Math.abs(samples[index] as number));
    }
    const visiblePeak = peakScale.follow(wavePeak);
    const middleY = height / 2;
    const peakOffset = middleY * PEAK_HEIGHT;

    context.strokeStyle = colors.border;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, middleY);
    context.lineTo(width, middleY);
    context.stroke();

    context.strokeStyle = colors.foreground;
    context.lineWidth = WAVE_LINE_WIDTH;
    context.lineJoin = "round";
    context.beginPath();
    for (let x = 0; x <= width; x++) {
      const sampleIndex = firstSample + Math.floor((x / width) * visibleSamples);
      const y = middleY - ((samples[sampleIndex] as number) / visiblePeak) * peakOffset;
      if (x === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
  };
}

/**
 * Where to start drawing so a steady note stands still: the rising zero
 * crossing where the wave climbs fastest, within the first period. A string's
 * wave crosses zero several times per period, and its harmonics make the
 * gentler crossings drift; the steepest one marks the same point of every
 * cycle. Without a period, the first rising crossing.
 */
function findSteadyStart(samples: Float32Array, searchLimit: number, period: number | null): number {
  const searchEnd = period ? Math.min(searchLimit, Math.ceil(period) + 1) : searchLimit;
  let steepestIndex = 0;
  let steepestRise = 0;
  for (let index = 1; index < searchEnd; index++) {
    const previous = samples[index - 1] as number;
    const current = samples[index] as number;
    const isRisingCrossing = previous < 0 && current >= 0;
    if (!isRisingCrossing) continue;
    const rise = current - previous;
    if (!period) return index;
    if (rise > steepestRise) {
      steepestRise = rise;
      steepestIndex = index;
    }
  }
  return steepestIndex;
}
