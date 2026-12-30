// What's drawn behind the hero: the crown of bars around the ring and the
// Chladni sand. It runs its own loop, which goes on after the tuner stops
// until everything is back at rest, and then draws nothing until something
// changes.

import { createSpectrumAnalyzer, type SpectrumAnalyzer } from "../dsp/spectrum";
import type { PitchFrame } from "../pitch/types";
import type { DisplayState } from "../tuner/display";
import { fitCanvas } from "./canvas";
import { type Figure, figureForNote } from "./chladni-figure";
import { mixColors, palette } from "./colors";
import { createCrown } from "./crown";
import { BAR_COUNT, barHeightsOfSpectrum, CROWN_MAX_FREQUENCY } from "./crown-spectrum";
import { fractionCovered, REFERENCE_FRAMES_PER_SECOND } from "./easing";
import { type HeroLayout, measureHero, watchHeroLayout } from "./hero-layout";
import { loudnessOfLevel } from "./loudness";
import { createSand, type Sand } from "./sand";
import { createVisibilityMap } from "./sand-clearing";

/** The sand and the color react up to the edge of the ring's scale, in cents. */
const MAX_DEVIATION = 50;
/** From this deviation up, in cents, the color is fully muted. */
const MUTED_DEVIATION = 42;
/** The loudness and the color ease by this fraction per frame at 60 Hz, so neither flickers. */
const EASING_PER_FRAME = 0.2;
/** The longest step drawn at once, in reference frames, after a stutter or a pause. */
const MAX_FRAMES_PER_STEP = 6;
const MILLISECONDS_PER_SECOND = 1000;
/** Closer than this to silence or to the muted color, it counts as there. */
const AT_REST_AMOUNT = 0.005;

export interface HeroBackground {
  /** Takes in the newest reading. */
  update(frame: PitchFrame, display: DisplayState): void;
  /** Back to rest, when the tuner stops listening. */
  stop(): void;
  /** Without the sand, only the crown is computed and drawn. */
  setSandShown(isShown: boolean): void;
}

export function createHeroBackground(hero: HTMLElement, canvas: HTMLCanvasElement): HeroBackground {
  const crown = createCrown();
  const targetBarHeights = new Float32Array(BAR_COUNT);
  let sand: Sand | null = null;
  let spectrumAnalyzer: SpectrumAnalyzer | null = null;
  let layout: HeroLayout = measureHero(hero);
  let visibilityAt: ((x: number, y: number) => number) | null = null;

  let figure: Figure | null = null;
  let cents = 0;
  let targetLoudness = 0;
  let targetTunedness = 0;
  let loudness = 0;
  /** From 0, far from the note, to 1, in tune. */
  let tunedness = 0;

  let animationFrameId = 0;
  let previousFrameTime: number | null = null;

  function layOut() {
    layout = measureHero(hero);
    if (sand) {
      sand.layOut(layout.width, layout.height);
      visibilityAt = createVisibilityMap(layout);
    }
    draw();
  }

  function draw() {
    const { context } = fitCanvas(canvas);
    const { muted, primary } = palette();
    const color = mixColors(muted, primary, tunedness);
    if (sand && visibilityAt) sand.draw(context, color, loudness, visibilityAt);
    crown.draw(context, layout.ring, color);
  }

  function move(seconds: number, frames: number) {
    const easing = fractionCovered(EASING_PER_FRAME, frames);
    loudness += (targetLoudness - loudness) * easing;
    tunedness += (targetTunedness - tunedness) * easing;
    crown.move(targetBarHeights, frames);
    sand?.move({ figure, cents, loudness }, layout.ring, seconds, frames);
  }

  function isAtRest(): boolean {
    const isQuiet = !figure && targetLoudness === 0 && loudness < AT_REST_AMOUNT && tunedness < AT_REST_AMOUNT;
    return isQuiet && crown.isAtRest() && (sand?.isAtRest() ?? true);
  }

  function animate(now: number) {
    const elapsedSeconds = previousFrameTime === null ? 0 : (now - previousFrameTime) / MILLISECONDS_PER_SECOND;
    previousFrameTime = now;
    move(now / MILLISECONDS_PER_SECOND, Math.min(MAX_FRAMES_PER_STEP, elapsedSeconds * REFERENCE_FRAMES_PER_SECOND));
    const hasSettledDown = isAtRest();
    if (hasSettledDown) {
      loudness = 0;
      tunedness = 0;
      previousFrameTime = null;
    }
    draw();
    animationFrameId = hasSettledDown ? 0 : requestAnimationFrame(animate);
  }

  /** Starts the loop if something has to move. */
  function wake() {
    if (animationFrameId === 0 && (!isAtRest() || targetBarHeights.some((height) => height > 0))) {
      animationFrameId = requestAnimationFrame(animate);
    }
  }

  function updateBars({ samples, sampleRate }: PitchFrame) {
    const isAnalyzerForFrame =
      spectrumAnalyzer?.settings.bufferSize === samples.length && spectrumAnalyzer.settings.sampleRate === sampleRate;
    if (!spectrumAnalyzer || !isAnalyzerForFrame) {
      spectrumAnalyzer = createSpectrumAnalyzer({
        bufferSize: samples.length,
        sampleRate,
        maxFrequency: CROWN_MAX_FREQUENCY,
        zeroPaddingFactor: 1,
      });
    }
    spectrumAnalyzer.analyze(samples);
    barHeightsOfSpectrum(spectrumAnalyzer, targetBarHeights);
  }

  watchHeroLayout(hero, layOut);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw);
  draw();

  return {
    update(frame, display) {
      figure = display.note ? figureForNote(display.note.midiNumber) : null;
      cents = Math.max(-MAX_DEVIATION, Math.min(MAX_DEVIATION, display.cents));
      targetLoudness = loudnessOfLevel(display.level);
      targetTunedness = display.note ? tunednessOf(display) : 0;
      if (display.isAudible) updateBars(frame);
      else targetBarHeights.fill(0);
      wake();
    },

    stop() {
      figure = null;
      targetLoudness = 0;
      targetTunedness = 0;
      targetBarHeights.fill(0);
      wake();
    },

    setSandShown(isShown) {
      if (isShown === (sand !== null)) return;
      sand = isShown ? createSand() : null;
      visibilityAt = null;
      layOut();
      wake();
    },
  };
}

/** How close to in tune the color shows it: slowly at first, then fast near the note. */
function tunednessOf({ cents, settled }: DisplayState): number {
  if (settled) return 1;
  const closeness = Math.max(0, 1 - Math.abs(cents) / MUTED_DEVIATION);
  return closeness ** 2;
}
