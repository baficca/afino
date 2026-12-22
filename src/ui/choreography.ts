// Plays a sequence of animation steps once, with the Web Animations API: the
// cover's entrance (src/ui/cover-entrance.ts) and the tuner's
// (src/ui/entrance.ts) are each a list of these steps, timed from the start.

export interface MotionStep {
  /** The pieces it moves. Several are staggered in document order. */
  selector: string;
  /** Where each piece comes from; it ends at its own style. */
  keyframes: Keyframe[];
  startMs: number;
  durationMs: number;
  /** A CSS easing, or the name of an easing token in tokens.css. */
  easing: string;
  /** Delay between one piece and the next, when the selector matches several. */
  staggerMs?: number;
  /** "backwards" (the default) keeps the piece at its first keyframe until its start. */
  fill?: FillMode;
}

// Shared keyframes: each is where a piece comes from, ending at its own style.
export const RISE_FROM_BLUR: Keyframe[] = [{ offset: 0, opacity: 0, translate: "0 12px", filter: "blur(6px)" }];
export const POP_FROM_BLUR: Keyframe[] = [{ offset: 0, opacity: 0, scale: 0.8, filter: "blur(8px)" }];

/** Circles traced around the ring use stroke-dashoffset over a pathLength of 100. */
export const ARC_EMPTY = 100;
export const ARC_FULL = 0;
/** An ease-in-out (cubic): a trace that starts and closes gently. */
export const TRACE_EASING = "cubic-bezier(0.65, 0, 0.35, 1)";

/**
 * Plays every step under `root`. `elapsedMs` skips that much of the sequence,
 * for one that has to keep time with something that started earlier.
 */
export function playSteps(root: ParentNode, steps: readonly MotionStep[], elapsedMs = 0) {
  for (const step of steps) {
    const easing = step.easing.startsWith("--") ? easingToken(step.easing) : step.easing;
    root.querySelectorAll(step.selector).forEach((element, index) => {
      element.animate(step.keyframes, {
        delay: step.startMs + index * (step.staggerMs ?? 0) - elapsedMs,
        duration: step.durationMs,
        easing,
        fill: step.fill ?? "backwards",
      });
    });
  }
}

/** An easing defined once in tokens.css, as a string the Web Animations API takes. */
function easingToken(token: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
}

export function prefersReducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}
