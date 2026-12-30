// The small wave in the "See the algorithm" button: the live signal while
// tuning, a still sine otherwise.

import { fitCanvas } from "./canvas";
import { palette } from "./colors";

/** Milliseconds of signal shown in the button. */
const VISIBLE_DURATION_MS = 15;
/** The tallest point of the wave reaches this fraction of half the canvas height. */
const PEAK_HEIGHT = 0.8;
/**
 * The live wave is scaled to its own peak so it reads at any volume, but never
 * by more than this level allows, so silence stays a flat line.
 */
const QUIETEST_SCALED_LEVEL = 0.01;
/** Cycles of the still sine drawn while the tuner isn't listening. */
const STILL_SINE_CYCLES = 2;
const LINE_WIDTH = 1.2;
const MILLISECONDS_PER_SECOND = 1000;

export function drawTeaser(canvas: HTMLCanvasElement, samples: Float32Array | null, sampleRate: number): void {
  const { context, width, height } = fitCanvas(canvas);
  const middleY = height / 2;
  const peakOffset = middleY * PEAK_HEIGHT;

  context.strokeStyle = palette().primary;
  context.lineWidth = LINE_WIDTH;
  context.lineJoin = "round";
  context.beginPath();

  if (!samples || samples.length === 0) {
    for (let x = 0; x <= width; x++) {
      const phase = (x / width) * STILL_SINE_CYCLES * 2 * Math.PI;
      const y = middleY - Math.sin(phase) * peakOffset;
      if (x === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
    return;
  }

  const visibleSamples = Math.min(
    samples.length - 1,
    Math.round((VISIBLE_DURATION_MS / MILLISECONDS_PER_SECOND) * sampleRate),
  );
  const firstSample = findRisingZeroCrossing(samples, samples.length - visibleSamples);
  let visiblePeak = QUIETEST_SCALED_LEVEL;
  for (let index = firstSample; index < firstSample + visibleSamples; index++) {
    visiblePeak = Math.max(visiblePeak, Math.abs(samples[index] as number));
  }
  for (let x = 0; x <= width; x++) {
    const sampleIndex = firstSample + Math.floor((x / width) * visibleSamples);
    const sample = (samples[sampleIndex] as number) / visiblePeak;
    const y = middleY - sample * peakOffset;
    if (x === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.stroke();
}

/** Index of the first sample where the wave goes from negative to non-negative, or 0. */
function findRisingZeroCrossing(samples: Float32Array, searchLimit: number): number {
  for (let index = 1; index < searchLimit; index++) {
    const previous = samples[index - 1] as number;
    const current = samples[index] as number;
    if (previous < 0 && current >= 0) return index;
  }
  return 0;
}
