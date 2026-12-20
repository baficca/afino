import { fitCanvas } from "./canvas";
import { palette } from "./colors";

/** Milliseconds of signal shown across the screen. */
const VISIBLE_DURATION_MS = 25;
const WAVE_OPACITY = 0.22;
/** A full-scale sample (±1) reaches this fraction of the canvas height from the middle. */
const FULL_SCALE_HEIGHT = 0.3;
/** Draw one point every this many CSS pixels. */
const PIXELS_PER_POINT = 2;

/**
 * The live waveform behind the hero. It starts drawing at a point where the
 * wave crosses zero going up, so a steady note stands still instead of
 * scrolling. The scale is fixed, so the wave grows and shrinks with the volume.
 */
export function drawWave(canvas: HTMLCanvasElement, samples: Float32Array | null, sampleRate: number): void {
  const { context, width, height } = fitCanvas(canvas);
  if (!samples || samples.length === 0) return;

  const visibleSamples = Math.min(samples.length - 1, Math.round((VISIBLE_DURATION_MS / 1000) * sampleRate));
  const firstSample = findRisingZeroCrossing(samples, samples.length - visibleSamples);

  const middleY = height / 2;
  const fullScale = height * FULL_SCALE_HEIGHT;
  context.strokeStyle = palette().muted;
  context.globalAlpha = WAVE_OPACITY;
  context.lineWidth = 1;
  context.beginPath();
  for (let x = 0; x <= width; x += PIXELS_PER_POINT) {
    const sampleIndex = firstSample + Math.floor((x / width) * visibleSamples);
    const sample = Math.max(-1, Math.min(1, samples[sampleIndex] as number));
    const y = middleY - sample * fullScale;
    if (x === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.stroke();
  context.globalAlpha = 1;
}

/** Index of the first sample where the wave goes from negative to non-negative, or 0. */
export function findRisingZeroCrossing(samples: Float32Array, searchLimit: number): number {
  for (let index = 1; index < searchLimit; index++) {
    const previous = samples[index - 1] as number;
    const current = samples[index] as number;
    if (previous < 0 && current >= 0) return index;
  }
  return 0;
}
