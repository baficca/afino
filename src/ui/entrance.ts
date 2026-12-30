// The hero's entrance, played once when the tuner page loads.
//
// The tuner's inline <head> script decides which one before the first frame
// and hides the pieces until then (tuner.css):
// - "direct": the logo and the ring rise out of a slight blur, then what
//   surrounds them, one after another;
// - "cover": arriving from the language cover, the ring and the logo travel
//   in a view transition (view-transition.css) and the tuner tunes itself in.
//   An arc sweeps around the landing ring and closes, the same gesture as a
//   note settling, a ripple of light spreads out from it, and the start button
//   pops in inside it. Around them, the links come down from the top, the
//   controls rise, the strings are plucked in one by one, and the algorithm
//   button rises.
//
// Each entrance is a list of steps, timed from the start of the entrance.

import {
  ARC_EMPTY,
  ARC_FULL,
  type MotionStep,
  POP_FROM_BLUR,
  playSteps,
  prefersReducedMotion,
  RISE_FROM_BLUR,
  TRACE_EASING,
} from "./choreography";
import { palette } from "./colors";

export type EntranceKind = "direct" | "cover";

/** What the inline <head> script publishes once the page is revealed. */
export interface Entrance {
  kind: EntranceKind;
  /** When the page was revealed, in ms (performance.now() time). */
  revealTime: number;
}

declare global {
  interface Window {
    /** Set by the tuner's inline <head> script (src/pages/tuner-page.ts). */
    heroEntrance?: Promise<Entrance>;
  }
}

/** Classes the inline <head> script sets to hide the pieces until the entrance plays them in. */
const ENTERING_CLASSES = ["entering", "entering-from-cover"];

// ------------------------------------------------------------- keyframes
const DESCEND_FROM_BLUR: Keyframe[] = [{ offset: 0, opacity: 0, translate: "0 -10px", filter: "blur(6px)" }];
const PLUCK_IN: Keyframe[] = [{ offset: 0, opacity: 0, translate: "0 8px", filter: "blur(4px)" }];
/** The crown and the sand have no edge to move by, so they only fade in. */
const FADE_IN: Keyframe[] = [{ offset: 0, opacity: 0 }];
const DOT_POP: Keyframe[] = [{ offset: 0, scale: 0 }];

/** Fraction of the sweep at which the arc closes; it glows until it fades. */
const SWEEP_CLOSED_AT = 0.55;
const SWEEP_FADE_FROM = 0.75;
const SWEEP_GLOW_RADIUS = "10px";

function sweepKeyframes(glowColor: string): Keyframe[] {
  return [
    { offset: 0, strokeDashoffset: ARC_EMPTY, filter: `drop-shadow(0 0 0 ${glowColor})`, easing: TRACE_EASING },
    {
      offset: SWEEP_CLOSED_AT,
      strokeDashoffset: ARC_FULL,
      filter: `drop-shadow(0 0 ${SWEEP_GLOW_RADIUS} ${glowColor})`,
    },
    { offset: SWEEP_FADE_FROM, strokeDashoffset: ARC_FULL, opacity: 1 },
    { offset: 1, strokeDashoffset: ARC_FULL, opacity: 0 },
  ];
}

/** The ripple leaves the ring this bright and thick, and spreads to this size of it while it fades and thins. */
const RIPPLE_START_OPACITY = 0.55;
const RIPPLE_START_WIDTH = 3;
const RIPPLE_END_WIDTH = 1;
const RIPPLE_END_SCALE = 1.18;
const RIPPLE: Keyframe[] = [
  { opacity: RIPPLE_START_OPACITY, strokeWidth: RIPPLE_START_WIDTH, scale: 1 },
  { opacity: 0, strokeWidth: RIPPLE_END_WIDTH, scale: RIPPLE_END_SCALE },
];

// ---------------------------------------------------------------- timing
const PIECE_DURATION_MS = 520;

/** On a direct load, everything rises in this order, this far apart. */
const DIRECT_ENTRANCE: MotionStep[] = [
  // Under everything, it takes the whole entrance to come in.
  { selector: ".hero-background", keyframes: FADE_IN, startMs: 120, durationMs: 900, easing: "--ease-out" },
  { selector: ".brand", keyframes: RISE_FROM_BLUR, startMs: 0, durationMs: PIECE_DURATION_MS, easing: "--ease-out" },
  // The ring is the largest piece, so it takes a little longer.
  { selector: ".ring", keyframes: RISE_FROM_BLUR, startMs: 80, durationMs: 700, easing: "--ease-out" },
  {
    selector: ".top-links",
    keyframes: RISE_FROM_BLUR,
    startMs: 160,
    durationMs: PIECE_DURATION_MS,
    easing: "--ease-out",
  },
  {
    selector: ".controls",
    keyframes: RISE_FROM_BLUR,
    startMs: 210,
    durationMs: PIECE_DURATION_MS,
    easing: "--ease-out",
  },
  {
    selector: ".strings",
    keyframes: RISE_FROM_BLUR,
    startMs: 280,
    durationMs: PIECE_DURATION_MS,
    easing: "--ease-out",
  },
  { selector: ".hint", keyframes: RISE_FROM_BLUR, startMs: 330, durationMs: PIECE_DURATION_MS, easing: "--ease-out" },
  {
    selector: ".algorithm-launcher",
    keyframes: RISE_FROM_BLUR,
    startMs: 400,
    durationMs: PIECE_DURATION_MS,
    easing: "--ease-out",
  },
];

/** From the cover, the sweep starts as the ring is about to land (its view transition takes 900 ms). */
const SWEEP_START_MS = 380;
const SWEEP_DURATION_MS = 1100;
/** The ripple leaves the ring the moment the sweep closes. */
const RIPPLE_START_MS = SWEEP_START_MS + SWEEP_DURATION_MS * SWEEP_CLOSED_AT;
const RIPPLE_DURATION_MS = 1100;
const STRINGS_START_MS = 820;
const STRING_STAGGER_MS = 70;

function coverEntrance(glowColor: string): MotionStep[] {
  return [
    {
      selector: ".ring .closed",
      keyframes: sweepKeyframes(glowColor),
      startMs: SWEEP_START_MS,
      durationMs: SWEEP_DURATION_MS,
      easing: "linear",
    },
    // The crown sits around the ring, so it waits for it to land.
    { selector: ".hero-background", keyframes: FADE_IN, startMs: 800, durationMs: 1000, easing: "--ease-out" },
    // Unlike the others, it's only seen while it plays.
    {
      selector: ".ring .ripple",
      keyframes: RIPPLE,
      startMs: RIPPLE_START_MS,
      durationMs: RIPPLE_DURATION_MS,
      easing: "--ease-out",
      fill: "none",
    },
    {
      selector: ".overlay-idle .start-button",
      keyframes: POP_FROM_BLUR,
      startMs: 560,
      durationMs: 700,
      easing: "--spring-pop",
    },
    { selector: ".top-links", keyframes: DESCEND_FROM_BLUR, startMs: 600, durationMs: 600, easing: "--ease-out" },
    {
      selector: ".controls",
      keyframes: RISE_FROM_BLUR,
      startMs: 720,
      durationMs: PIECE_DURATION_MS,
      easing: "--ease-out",
    },
    {
      selector: ".strings li",
      keyframes: PLUCK_IN,
      startMs: STRINGS_START_MS,
      durationMs: 500,
      easing: "--ease-out",
      staggerMs: STRING_STAGGER_MS,
    },
    {
      selector: ".strings li i",
      keyframes: DOT_POP,
      startMs: STRINGS_START_MS,
      durationMs: 600,
      easing: "--spring-pop",
      staggerMs: STRING_STAGGER_MS,
    },
    {
      selector: ".hint",
      keyframes: RISE_FROM_BLUR,
      startMs: 1250,
      durationMs: PIECE_DURATION_MS,
      easing: "--ease-out",
    },
    {
      selector: ".algorithm-launcher",
      keyframes: RISE_FROM_BLUR,
      startMs: 1300,
      durationMs: PIECE_DURATION_MS,
      easing: "--ease-out",
    },
  ];
}

/** Plays the entrance once. Without motion, it only shows the pieces. */
export function playEntrance(hero: HTMLElement, { kind, revealTime }: Entrance) {
  if (!prefersReducedMotion()) {
    const steps = kind === "cover" ? coverEntrance(palette().primary) : DIRECT_ENTRANCE;
    // From the cover, the entrance keeps time with the view transition, which
    // started at the reveal; a direct load starts now, whenever this runs.
    const elapsedMs = kind === "cover" ? performance.now() - revealTime : 0;
    playSteps(hero, steps, elapsedMs);
  }
  // The animations now hold the pieces at their first keyframe.
  document.documentElement.classList.remove(...ENTERING_CLASSES);
}
