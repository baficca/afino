// Where the sand may show: nothing passes behind text, so it fades out around
// the ring, the controls, and everything else that's read, and before the
// bottom of the hero, where the plain explanation begins.

import { smoothStep } from "./easing";
import type { Box, HeroLayout } from "./hero-layout";

/** The sand fades in between these distances from the ring's center, in ring units. */
const RING_CLEAR_RADIUS = 172;
const RING_FADE_END_RADIUS = 235;
/** …and between these distances from any other piece, in CSS pixels. */
const PIECE_CLEAR_DISTANCE = 10;
const PIECE_FADE_END_DISTANCE = 56;
/** It fades out between these fractions of the hero's height. */
const BOTTOM_FADE_START = 0.72;
const BOTTOM_FADE_END = 0.98;

/** Side of each square of the map, in CSS pixels: fine enough for the fades not to show steps. */
const CELL_SIZE = 6;

/** How visible the sand is at a point of the hero, from 0 to 1. */
export function sandVisibility({ ring, pieces, height }: HeroLayout, x: number, y: number): number {
  const ringDistance = Math.hypot(x - ring.centerX, y - ring.centerY) / ring.unit;
  let visibility = smoothStep(RING_CLEAR_RADIUS, RING_FADE_END_RADIUS, ringDistance);
  for (const piece of pieces) {
    if (visibility === 0) return 0;
    const pieceVisibility = smoothStep(PIECE_CLEAR_DISTANCE, PIECE_FADE_END_DISTANCE, distanceToBox(piece, x, y));
    visibility = Math.min(visibility, pieceVisibility);
  }
  return visibility * (1 - smoothStep(height * BOTTOM_FADE_START, height * BOTTOM_FADE_END, y));
}

/** Distance from a point to the nearest edge of a box, or 0 inside it. */
function distanceToBox(box: Box, x: number, y: number): number {
  const distanceX = Math.max(box.left - x, 0, x - (box.left + box.width));
  const distanceY = Math.max(box.top - y, 0, y - (box.top + box.height));
  return Math.hypot(distanceX, distanceY);
}

/**
 * The visibility of the whole hero, worked out once per layout: a lookup per
 * grain costs far less on each frame than its distance to every piece.
 */
export function createVisibilityMap(layout: HeroLayout): (x: number, y: number) => number {
  const columns = Math.ceil(layout.width / CELL_SIZE);
  const rows = Math.ceil(layout.height / CELL_SIZE);
  const cells = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const cellCenterX = (column + 0.5) * CELL_SIZE;
      const cellCenterY = (row + 0.5) * CELL_SIZE;
      cells[row * columns + column] = sandVisibility(layout, cellCenterX, cellCenterY);
    }
  }
  return (x, y) => {
    const column = Math.floor(x / CELL_SIZE);
    const row = Math.floor(y / CELL_SIZE);
    if (column < 0 || column >= columns || row < 0 || row >= rows) return 0;
    return cells[row * columns + column] as number;
  };
}
