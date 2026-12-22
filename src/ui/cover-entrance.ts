// The language cover's entrance (spec §7), played once when it loads: the
// cover tunes a string. The ring is traced around from the top; a string at
// rest appears across it, and when the ring closes the string is plucked (the
// wave itself, in src/cover.ts). Then the name comes in letter by letter, the
// tagline line by line, and the language buttons pop in.
//
// The cover's inline <head> script hides the pieces until then (cover.css).

import {
  ARC_EMPTY,
  ARC_FULL,
  type MotionStep,
  POP_FROM_BLUR,
  playSteps,
  prefersReducedMotion,
  TRACE_EASING,
} from "./choreography";

/** The class the inline <head> script sets to hide the pieces until the entrance plays them in. */
const ENTERING_CLASS = "entering";

const RING_TRACE: Keyframe[] = [{ offset: 0, strokeDashoffset: ARC_EMPTY }, { strokeDashoffset: ARC_FULL }];
const STRING_APPEARS: Keyframe[] = [{ offset: 0, opacity: 0 }];
const LETTER_RISES: Keyframe[] = [{ offset: 0, opacity: 0, translate: "0 0.35em", filter: "blur(8px)" }];
const LINE_RISES: Keyframe[] = [{ offset: 0, opacity: 0, translate: "0 8px", filter: "blur(4px)" }];

const RING_TRACE_START_MS = 100;
const RING_TRACE_DURATION_MS = 1000;
/** The string is plucked the moment the ring closes. */
export const STRING_PLUCK_MS = RING_TRACE_START_MS + RING_TRACE_DURATION_MS;
/** The string at rest fades in halfway through the trace. */
const STRING_APPEARS_MS = RING_TRACE_START_MS + RING_TRACE_DURATION_MS / 2;
const STRING_APPEARS_DURATION_MS = 400;
const LETTERS_START_MS = 650;
const LETTER_STAGGER_MS = 60;
const LETTER_DURATION_MS = 800;
const TAGLINE_START_MS = 1050;
const TAGLINE_LINE_STAGGER_MS = 110;
const TAGLINE_LINE_DURATION_MS = 600;
/** Both buttons pop in together: neither language comes first. */
const BUTTONS_START_MS = 1300;
const BUTTON_DURATION_MS = 700;

const COVER_ENTRANCE: MotionStep[] = [
  {
    selector: ".cover-ring circle",
    keyframes: RING_TRACE,
    startMs: RING_TRACE_START_MS,
    durationMs: RING_TRACE_DURATION_MS,
    easing: TRACE_EASING,
  },
  {
    selector: ".cover-wave",
    keyframes: STRING_APPEARS,
    startMs: STRING_APPEARS_MS,
    durationMs: STRING_APPEARS_DURATION_MS,
    easing: "--ease-out",
  },
  {
    selector: ".cover-title span",
    keyframes: LETTER_RISES,
    startMs: LETTERS_START_MS,
    durationMs: LETTER_DURATION_MS,
    easing: "--ease-out",
    staggerMs: LETTER_STAGGER_MS,
  },
  {
    selector: ".cover-tagline span",
    keyframes: LINE_RISES,
    startMs: TAGLINE_START_MS,
    durationMs: TAGLINE_LINE_DURATION_MS,
    easing: "--ease-out",
    staggerMs: TAGLINE_LINE_STAGGER_MS,
  },
  {
    selector: ".cover-languages a",
    keyframes: POP_FROM_BLUR,
    startMs: BUTTONS_START_MS,
    durationMs: BUTTON_DURATION_MS,
    easing: "--spring-pop",
  },
];

/**
 * Plays the entrance once and returns when it started, in ms
 * (performance.now() time), for the pluck to keep time with it. Without
 * motion, it only shows the pieces and returns null.
 */
export function playCoverEntrance(cover: HTMLElement): number | null {
  const startTime = prefersReducedMotion() ? null : performance.now();
  if (startTime !== null) playSteps(cover, COVER_ENTRANCE);
  // The animations now hold the pieces at their first keyframe.
  document.documentElement.classList.remove(ENTERING_CLASS);
  return startTime;
}
