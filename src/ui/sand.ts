// Chladni sand: grains that rest on a regular grid in silence and gather on
// the still lines of a note's figure (src/ui/chladni-figure.ts) while it
// sounds. Out of tune, the sand spreads wide and trembles; in tune, it's
// sharp and still.
//
// The amounts per frame are for the 60 frames per second they were chosen at
// (src/ui/easing.ts).

import { type Figure, plateWaves, stepToStillLine } from "./chladni-figure";
import { fractionCovered } from "./easing";
import type { RingPlace } from "./hero-layout";

/** Distance between grains at rest, in CSS pixels. It widens on large screens to stay under the cap. */
const GRAIN_SPACING = 10;
const MAX_GRAINS = 14_000;
/** Side of a grain, in CSS pixels. */
const GRAIN_SIZE = 1.4;
/** Length of one plate unit, in ring units. */
const PLATE_SIZE = 235;

/** Fraction of the way to the nearest still line covered per frame, for a sound that isn't faint. */
const PULL_PER_FRAME = 0.16;
/** The pull is at full strength from 1 / this loudness up. */
const PULL_LOUDNESS_GAIN = 3;
/** Fraction of the way back to the grid covered per frame, once the note is gone. */
const RETURN_PER_FRAME = 0.035;
/**
 * When one note takes over from another, the grains first let go of the old
 * figure and head for the grid, this fast and for this many frames (0.4 s).
 * Going straight from figure to figure, they'd bunch up more each time and
 * leave gaps in the lines.
 */
const RELEASE_PER_FRAME = 0.12;
const RELEASE_FRAMES = 24;

/** Width of the band of sand along a line, in CSS pixels: in tune, and added per cent of deviation. */
const IN_TUNE_BAND_WIDTH = 2.6;
const BAND_WIDTH_PER_CENT = 0.17;
const BAND_EASING_PER_FRAME = 0.06;
/** Random shake per frame, in CSS pixels per cent of deviation at full loudness. */
const SHAKE_PER_CENT = 0.045;

const QUIET_OPACITY = 0.32;
const LOUDNESS_OPACITY = 0.5;
/** Fainter grains aren't drawn. */
const MIN_VISIBLE_OPACITY = 0.01;

/** Closer than this to where it rests, in CSS pixels, the sand is put there and stops. */
const AT_REST_DISTANCE = 0.2;

/** What makes the sand move. */
export interface SandSignal {
  /** The figure of the note that's sounding, or null to return to the grid. */
  figure: Figure | null;
  cents: number;
  /** 0–1 */
  loudness: number;
}

export interface Sand {
  /** Puts the grains on a grid over the hero. Does nothing if its size didn't change. */
  layOut(width: number, height: number): void;
  /** Moves the grains by `frames` reference frames. */
  move(signal: SandSignal, ring: RingPlace, seconds: number, frames: number): void;
  draw(
    context: CanvasRenderingContext2D,
    color: string,
    loudness: number,
    visibilityAt: (x: number, y: number) => number,
  ): void;
  isAtRest(): boolean;
  /** Where the grains are, without their place across the band. */
  positions(): { x: Float32Array; y: Float32Array };
}

export function createSand(): Sand {
  let laidOutWidth = 0;
  let laidOutHeight = 0;
  let grainCount = 0;
  let homeX = new Float32Array(0);
  let homeY = new Float32Array(0);
  let positionX = new Float32Array(0);
  let positionY = new Float32Array(0);
  /** Each grain's own fixed place across the band, which turns the thin line into a band of sand. */
  let scatterX = new Float32Array(0);
  let scatterY = new Float32Array(0);
  let bandWidth = 0;
  let atRest = true;
  let currentFigure: Figure | null = null;
  /** What's left of letting go of the previous figure, in reference frames. */
  let releaseFramesLeft = 0;
  const step = { u: 0, v: 0 };

  return {
    layOut(width, height) {
      if (width === laidOutWidth && height === laidOutHeight) return;
      laidOutWidth = width;
      laidOutHeight = height;
      const spacing = grainSpacing(width, height);
      const columns = Math.floor(width / spacing);
      const rows = Math.floor(height / spacing);
      grainCount = columns * rows;
      homeX = new Float32Array(grainCount);
      homeY = new Float32Array(grainCount);
      for (let grain = 0; grain < grainCount; grain++) {
        homeX[grain] = ((grain % columns) + 0.5) * spacing;
        homeY[grain] = (Math.floor(grain / columns) + 0.5) * spacing;
      }
      positionX = homeX.slice();
      positionY = homeY.slice();
      scatterX = Float32Array.from({ length: grainCount }, randomBell);
      scatterY = Float32Array.from({ length: grainCount }, randomBell);
      bandWidth = 0;
      atRest = true;
    },

    move({ figure, cents, loudness }, ring, seconds, frames) {
      if (figure && currentFigure && figure !== currentFigure) releaseFramesLeft = RELEASE_FRAMES;
      currentFigure = figure;
      if (!figure && atRest) return;
      const isReleasing = figure !== null && releaseFramesLeft > 0;
      releaseFramesLeft = Math.max(0, releaseFramesLeft - frames);

      const deviation = Math.abs(cents);
      const targetBandWidth = figure ? IN_TUNE_BAND_WIDTH + deviation * BAND_WIDTH_PER_CENT : 0;
      bandWidth += (targetBandWidth - bandWidth) * fractionCovered(BAND_EASING_PER_FRAME, frames);

      const plateSize = PLATE_SIZE * ring.unit;
      const pullPerFrame = PULL_PER_FRAME * Math.min(1, loudness * PULL_LOUDNESS_GAIN);
      const pull = figure && !isReleasing ? fractionCovered(pullPerFrame, frames) * plateSize : 0;
      const waves = figure ? plateWaves(figure, cents, seconds) : null;
      // Random steps add up with the square root of their number.
      const shake = loudness * deviation * SHAKE_PER_CENT * Math.sqrt(frames);
      // While a note sounds, or fades out, only the pull moves the grains.
      const returnPerFrame = isReleasing ? RELEASE_PER_FRAME : figure ? 0 : RETURN_PER_FRAME;
      const returnFraction = fractionCovered(returnPerFrame, frames);

      let farthestFromHome = 0;
      for (let grain = 0; grain < grainCount; grain++) {
        let x = positionX[grain] as number;
        let y = positionY[grain] as number;
        if (waves && pull > 0) {
          stepToStillLine(waves, (x - ring.centerX) / plateSize, (y - ring.centerY) / plateSize, step);
          x += step.u * pull + (Math.random() - 0.5) * shake;
          y += step.v * pull + (Math.random() - 0.5) * shake;
        }
        const toHomeX = (homeX[grain] as number) - x;
        const toHomeY = (homeY[grain] as number) - y;
        positionX[grain] = x + toHomeX * returnFraction;
        positionY[grain] = y + toHomeY * returnFraction;
        farthestFromHome = Math.max(farthestFromHome, Math.abs(toHomeX), Math.abs(toHomeY));
      }

      atRest = !figure && farthestFromHome < AT_REST_DISTANCE && bandWidth < AT_REST_DISTANCE;
      if (atRest) {
        positionX.set(homeX);
        positionY.set(homeY);
        bandWidth = 0;
      }
    },

    draw(context, color, loudness, visibilityAt) {
      const opacity = QUIET_OPACITY + loudness * LOUDNESS_OPACITY;
      context.fillStyle = color;
      for (let grain = 0; grain < grainCount; grain++) {
        const x = (positionX[grain] as number) + (scatterX[grain] as number) * bandWidth;
        const y = (positionY[grain] as number) + (scatterY[grain] as number) * bandWidth;
        const grainOpacity = visibilityAt(x, y) * opacity;
        if (grainOpacity < MIN_VISIBLE_OPACITY) continue;
        context.globalAlpha = grainOpacity;
        context.fillRect(x - GRAIN_SIZE / 2, y - GRAIN_SIZE / 2, GRAIN_SIZE, GRAIN_SIZE);
      }
      context.globalAlpha = 1;
    },

    isAtRest: () => atRest,
    positions: () => ({ x: positionX, y: positionY }),
  };
}

/** The usual spacing, or as much wider as it takes for the grains to stay under the cap. */
export function grainSpacing(width: number, height: number): number {
  return Math.max(GRAIN_SPACING, Math.sqrt((width * height) / MAX_GRAINS));
}

/** A random number from a bell curve around 0 with a standard deviation of 1. */
function randomBell(): number {
  // Three uniform numbers add up to a rough bell curve, centered on 1.5 with a deviation of 0.5.
  const sum = Math.random() + Math.random() + Math.random();
  return (sum - 1.5) / 0.5;
}
