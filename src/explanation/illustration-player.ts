// Plays the explanation's illustrations (spec §6): each one animates when it
// scrolls into view and replays after a pause on its last frame, while a small
// ring under it fills to show when. Off screen, nothing is drawn. With
// prefers-reduced-motion, only the final frame shows.

import type { UiText } from "../i18n/pt";
import { fitCanvas } from "../ui/canvas";
import { decimalFormat } from "../ui/charts/chart-style";
import { palette } from "../ui/colors";
import { type FigureId, isFigureId } from "./figures";
import type { Illustration, Scene } from "./illustration";

/** Seconds the last frame stays before the animation plays again: long enough to read its small labels. */
const REPLAY_PAUSE = 5;
/** An illustration starts once this fraction of it is on screen. */
const VISIBLE_FRACTION = 0.35;
const MILLISECONDS_PER_SECOND = 1000;

interface PlayingFigure {
  canvas: HTMLCanvasElement;
  illustration: Illustration;
  /** The ring that fills during the pause, if the page has one for this figure. */
  countdown: SVGElement | null;
  isVisible: boolean;
  /** When the current play started, in ms (requestAnimationFrame time). */
  startTime: number;
}

/** Plays every `canvas[data-figure]` under `root` with its illustration. */
export function playIllustrations(root: ParentNode, illustrations: Record<FigureId, Illustration>, text: UiText) {
  const formats = new Map<number, Intl.NumberFormat>();
  const formatDecimal = (value: number, fractionDigits: number) => {
    if (!formats.has(fractionDigits)) formats.set(fractionDigits, decimalFormat(text.locale, fractionDigits));
    return (formats.get(fractionDigits) as Intl.NumberFormat).format(value);
  };

  const figures: PlayingFigure[] = [];
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>("canvas[data-figure]")) {
    const figureId = canvas.dataset.figure;
    if (!isFigureId(figureId)) continue;
    const countdown = canvas.parentElement?.querySelector<SVGElement>(".replay-countdown") ?? null;
    figures.push({ canvas, illustration: illustrations[figureId], countdown, isVisible: false, startTime: 0 });
  }

  function draw(figure: PlayingFigure, elapsedSeconds: number) {
    const { context, width, height } = fitCanvas(figure.canvas);
    const scene: Scene = {
      context,
      width,
      height,
      colors: palette(),
      text: text.illustrations,
      chartText: text.charts,
      formatDecimal,
    };
    figure.illustration.draw(scene, elapsedSeconds);
  }

  const drawFinalFrame = (figure: PlayingFigure) => draw(figure, figure.illustration.duration);
  const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let animationFrameId = 0;

  function animate(now: number) {
    animationFrameId = 0;
    const visibleFigures = figures.filter((figure) => figure.isVisible);
    for (const figure of visibleFigures) {
      const elapsedSeconds = (now - figure.startTime) / MILLISECONDS_PER_SECOND;
      draw(figure, Math.min(elapsedSeconds, figure.illustration.duration));
      const secondsIntoPause = elapsedSeconds - figure.illustration.duration;
      if (secondsIntoPause > REPLAY_PAUSE) figure.startTime = now;
      showCountdown(
        figure,
        secondsIntoPause > 0 && secondsIntoPause <= REPLAY_PAUSE ? secondsIntoPause / REPLAY_PAUSE : null,
      );
    }
    if (visibleFigures.length > 0) animationFrameId = requestAnimationFrame(animate);
  }

  /** Shows how far the pause has gone (0–1), or hides the ring with null while the illustration plays. */
  function showCountdown(figure: PlayingFigure, pauseProgress: number | null) {
    if (!figure.countdown) return;
    figure.countdown.classList.toggle("counting", pauseProgress !== null);
    // While hiding, the ring keeps its fill and only fades out.
    if (pauseProgress !== null) figure.countdown.style.setProperty("--countdown-progress", String(pauseProgress));
  }

  function startAnimating() {
    if (!animationFrameId && !prefersReducedMotion.matches) animationFrameId = requestAnimationFrame(animate);
  }

  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const figure = figures.find((candidate) => candidate.canvas === entry.target);
        if (!figure) continue;
        if (entry.isIntersecting && !figure.isVisible) {
          figure.startTime = performance.now();
          showCountdown(figure, null);
        }
        figure.isVisible = entry.isIntersecting;
        if (entry.isIntersecting && prefersReducedMotion.matches) drawFinalFrame(figure);
      }
      startAnimating();
    },
    { threshold: VISIBLE_FRACTION },
  );
  for (const figure of figures) visibilityObserver.observe(figure.canvas);

  // A still frame has to be redrawn when its size, the theme, or the motion preference changes.
  const redrawStillFrames = () => {
    if (prefersReducedMotion.matches) figures.forEach(drawFinalFrame);
    else startAnimating();
  };
  addEventListener("resize", redrawStillFrames);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redrawStillFrames);
  prefersReducedMotion.addEventListener("change", redrawStillFrames);
}
