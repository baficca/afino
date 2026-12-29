// The language cover at / (spec §7): a wave breathes inside the ring. Picking
// a language saves it, flattens the wave, fades the text, and then navigates;
// the ring and the logo travel on to the tuner in the view transition.

import { isLanguage } from "./i18n/language";
import { saveLanguage } from "./i18n/saved-language";
import { registerServiceWorker } from "./pwa/service-worker";
import { fitCanvas } from "./ui/canvas";
import { palette } from "./ui/colors";
import { playCoverEntrance, STRING_PLUCK_MS } from "./ui/cover-entrance";

const MILLISECONDS_PER_SECOND = 1000;
const FULL_TURN = 2 * Math.PI;
/** Cycles of the wave across the ring. */
const CYCLES_ACROSS = 2.2;
/**
 * The wave is a fundamental and two harmonics, each drifting at its own speed
 * (turns of phase per second), so the shape keeps changing like a real string.
 */
const WAVE_HARMONICS: readonly { strength: number; drift: number }[] = [
  { strength: 0.55, drift: 1.6 },
  { strength: 0.9, drift: 3.2 },
  { strength: 0.35, drift: 4.8 },
];
/** A full-strength wave reaches this fraction of the canvas height from the middle. */
const WAVE_HEIGHT = 0.16;
/** The wave swells and shrinks between this fraction and full size… */
const BREATH_LOWEST = 0.5;
/** …this many radians per second. */
const BREATH_SPEED = 1.3;
/** A fainter echo behind the wave: its phase offset and size. */
const ECHO_PHASE_OFFSET = 1.2;
const ECHO_SCALE = 0.8;
const ECHO_LINE_WIDTH = 1.5;
const WAVE_LINE_WIDTH = 2;
const PIXELS_PER_POINT = 2;
/** After a language is picked: the wave flattens and the text fades in this time, then the page changes. */
const LEAVE_DURATION_MS = 320;
/**
 * The pluck in the entrance: the string is still until the ring closes, then
 * the wave swings out to this much more than its size and decays back, like a
 * plucked string. The swing grows in this many seconds and decays in these.
 */
const PLUCK_OVERSHOOT = 0.7;
const PLUCK_ATTACK_SECONDS = 0.06;
const PLUCK_DECAY_SECONDS = 0.45;

const cover = document.querySelector<HTMLElement>(".cover") as HTMLElement;
const canvas = document.querySelector<HTMLCanvasElement>(".cover-wave") as HTMLCanvasElement;
const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

/** When the entrance started, or null without motion (the string is already sounding). */
const entranceStartTime = playCoverEntrance(cover);

/** When the visitor picked a language, in ms (requestAnimationFrame time), or null before that. */
let leaveStartTime: number | null = null;

function drawWave(now: number) {
  const { context, width, height } = fitCanvas(canvas);
  const colors = palette();
  const seconds = now / MILLISECONDS_PER_SECOND;
  const breath = BREATH_LOWEST + (1 - BREATH_LOWEST) * (0.5 + 0.5 * Math.sin(seconds * BREATH_SPEED));
  const leaveProgress = leaveStartTime === null ? 0 : Math.min(1, (now - leaveStartTime) / LEAVE_DURATION_MS);
  const remainingHeight = 1 - leaveProgress;
  const pluck = pluckAmplitude(now);

  const stroke = (color: string, lineWidth: number, phaseOffset: number, scale: number) => {
    context.strokeStyle = color;
    context.lineWidth = lineWidth;
    context.beginPath();
    for (let x = 0; x <= width; x += PIXELS_PER_POINT) {
      const phase = (x / width) * FULL_TURN * CYCLES_ACROSS;
      let value = 0;
      WAVE_HARMONICS.forEach(({ strength, drift }, index) => {
        const harmonicNumber = index + 1;
        value += strength * Math.sin(harmonicNumber * phase + drift * seconds + phaseOffset);
      });
      // Tapers to nothing at both sides, where the wave meets the ring.
      const taper = Math.sin((x / width) * Math.PI);
      const y = height / 2 - value * height * WAVE_HEIGHT * breath * pluck * remainingHeight * scale * taper;
      if (x === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
  };
  stroke(colors.border, ECHO_LINE_WIDTH, ECHO_PHASE_OFFSET, ECHO_SCALE);
  stroke(colors.primary, WAVE_LINE_WIDTH, 0, 1);
}

/** How far the string swings at `now`: 0 at rest before the pluck, above 1 right after it, settling to 1 (its normal size). */
function pluckAmplitude(now: number): number {
  if (entranceStartTime === null) return 1;
  const secondsSincePluck = (now - entranceStartTime - STRING_PLUCK_MS) / MILLISECONDS_PER_SECOND;
  if (secondsSincePluck < 0) return 0;
  const attack = 1 - Math.exp(-secondsSincePluck / PLUCK_ATTACK_SECONDS);
  const decayingSwing = PLUCK_OVERSHOOT * Math.exp(-secondsSincePluck / PLUCK_DECAY_SECONDS);
  return attack * (1 + decayingSwing);
}

function animate(now: number) {
  drawWave(now);
  if (!prefersReducedMotion.matches) requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

// A still wave is redrawn when it can't follow the theme or the size on its own.
const redrawStill = () => {
  if (prefersReducedMotion.matches) drawWave(performance.now());
};
addEventListener("resize", redrawStill);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redrawStill);

cover.querySelector(".cover-languages")?.addEventListener("click", (event) => {
  const link = (event.target as Element).closest<HTMLAnchorElement>("a[data-language]");
  const language = link?.dataset.language;
  if (!link || !isLanguage(language)) return;
  saveLanguage(language);
  // Without motion, the link just navigates.
  if (prefersReducedMotion.matches || event.defaultPrevented) return;
  const opensElsewhere =
    (event as MouseEvent).metaKey || (event as MouseEvent).ctrlKey || (event as MouseEvent).shiftKey;
  if (opensElsewhere) return;
  event.preventDefault();
  leaveStartTime = performance.now();
  cover.classList.add("leaving");
  setTimeout(() => location.assign(link.href), LEAVE_DURATION_MS);
});

registerServiceWorker();
