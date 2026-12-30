// The crown: thin bars around the ring with the sound's spectrum
// (src/ui/crown-spectrum.ts). It's the volume indicator, and rests as a ring
// of tiny dots.

import { withAlpha } from "./colors";
import { BAR_COUNT } from "./crown-spectrum";
import { fractionCovered } from "./easing";
import type { RingPlace } from "./hero-layout";

/** Where the bars start and how large they are, in ring units. The shortest one is a dot. */
const INNER_RADIUS = 143;
const BAR_WIDTH = 2.4;
const SHORTEST_BAR = 1.5;
const EXTRA_LENGTH = 25;

/** Fraction of the way to its new height a bar covers per frame at 60 Hz: it jumps up and falls slowly. */
const RISE_PER_FRAME = 0.5;
const FALL_PER_FRAME = 0.12;

/** A dot's opacity. A bar adds its height (0–1) to it, up to the maximum. */
const DOT_OPACITY = 0.22;
const MAX_OPACITY = 0.92;

/** Shorter than this (0–1), a bar is a dot. */
const AT_REST_HEIGHT = 0.004;

export interface Crown {
  /** Moves the bars towards `targetHeights` (0–1) by `frames` reference frames. */
  move(targetHeights: Float32Array, frames: number): void;
  draw(context: CanvasRenderingContext2D, ring: RingPlace, color: string): void;
  isAtRest(): boolean;
}

export function createCrown(): Crown {
  const heights = new Float32Array(BAR_COUNT);
  let atRest = true;

  return {
    move(targetHeights, frames) {
      const rise = fractionCovered(RISE_PER_FRAME, frames);
      const fall = fractionCovered(FALL_PER_FRAME, frames);
      atRest = true;
      for (let bar = 0; bar < BAR_COUNT; bar++) {
        const height = heights[bar] as number;
        const target = targetHeights[bar] as number;
        const movedHeight = height + (target - height) * (target > height ? rise : fall);
        const isDot = target === 0 && movedHeight < AT_REST_HEIGHT;
        heights[bar] = isDot ? 0 : movedHeight;
        if (!isDot) atRest = false;
      }
    },

    draw(context, { centerX, centerY, unit }, color) {
      context.lineWidth = BAR_WIDTH * unit;
      context.lineCap = "round";
      for (let bar = 0; bar < BAR_COUNT; bar++) {
        const height = heights[bar] as number;
        const angleFromTop = (bar / BAR_COUNT) * 2 * Math.PI;
        const directionX = Math.sin(angleFromTop);
        const directionY = -Math.cos(angleFromTop);
        const innerRadius = INNER_RADIUS * unit;
        const outerRadius = innerRadius + (SHORTEST_BAR + height * EXTRA_LENGTH) * unit;
        context.strokeStyle = withAlpha(color, Math.min(MAX_OPACITY, DOT_OPACITY + height));
        context.beginPath();
        context.moveTo(centerX + directionX * innerRadius, centerY + directionY * innerRadius);
        context.lineTo(centerX + directionX * outerRadius, centerY + directionY * outerRadius);
        context.stroke();
      }
    },

    isAtRest: () => atRest,
  };
}
