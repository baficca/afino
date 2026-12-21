// Writes the display state to the hero imperatively: ring, readout, halo,
// strings, supporting text, and the screen reader announcement.

import { noteFromMidiNumber, solfegeName } from "../dsp/notes";
import type { UiText } from "../i18n/pt";
import { DISPLAY, type DisplayState } from "../tuner/display";
import type { Preset } from "../tuner/presets";

export type TunerState = "idle" | "starting" | "active" | "denied";

/** Ring geometry, in the SVG's 300 × 300 viewBox (must match index.html). */
const RING_CENTER = 150;
const RING_RADIUS = 128;
/** The arc covers half the ring (180°) at the edge of the scale, ±50 cents. */
const HALF_RING_DEGREES = 180;
const CENTS_AT_HALF_RING = 50;
const DEGREES_PER_CENT = HALF_RING_DEGREES / CENTS_AT_HALF_RING;
/** Below this, the arc is too small to draw. */
const MIN_ARC_DEGREES = 0.5;

/**
 * Halo thickness and opacity grow with the level, on a decibel scale (closer
 * to how loudness is heard): from nothing at the volume gate to full at this
 * RMS, a bit above a low string played hard into a phone. The high E, around
 * 0.017, lands near the middle.
 */
const HALO_FULL_LEVEL = 0.1;
const HALO_MIN_WIDTH = 1;
const HALO_EXTRA_WIDTH = 11;
const HALO_MIN_OPACITY = 0.06;
const HALO_EXTRA_OPACITY = 0.2;

/** While a note is held, the readout fades from 1 down to this opacity. */
const HOLD_MIN_OPACITY = 0.25;
/** How long a note must stay before it's announced to screen readers, in ms. */
const ANNOUNCE_AFTER = 700;
/** Scale of the ring's pulse when the note settles, and its duration in ms. */
const SETTLE_PULSE_SCALE = 1.03;
const SETTLE_PULSE_DURATION = 500;

export function createTunerView(hero: HTMLElement, announcer: HTMLElement, text: UiText) {
  const find = <T extends Element = HTMLElement>(selector: string) => hero.querySelector<T>(selector) as T;
  const ring = find(".ring");
  const deviationArc = find<SVGPathElement>(".deviation");
  const halo = find<SVGCircleElement>(".halo");
  const readout = find(".readout");
  const noteElement = find(".note");
  const letterElement = find(".note-letter");
  const octaveElement = find(".note-octave");
  const solfegeElement = find(".solfege");
  const frequencyElement = find(".hz");
  const centsElement = find(".cents");
  const stringList = find(".strings");
  const hint = find(".hint");

  const decimalFormat = (fractionDigits: number) =>
    new Intl.NumberFormat(text.locale, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
  const frequencyFormat = decimalFormat(2);
  const centsFormat = decimalFormat(1);

  let state: TunerState | null = null;
  /** Once the microphone is allowed, starting doesn't show the browser's prompt. */
  let isMicrophoneAllowed = false;
  let stringItems: HTMLLIElement[] = [];
  let currentNoteName = "";
  let currentNoteSince = 0;
  let lastAnnouncement = "";

  function setState(nextState: TunerState) {
    if (nextState === state) return;
    state = nextState;
    hero.dataset.state = nextState;
    hint.textContent = hintFor(nextState);
    for (const button of hero.querySelectorAll<HTMLButtonElement>(".start-button")) {
      button.disabled = nextState === "starting";
    }
    if (nextState !== "active") clearReadout();
  }

  /**
   * One short line per state. iOS may ask for the microphone again on every
   * launch, so that's said while its prompt is on screen, not up front.
   * Checked on every change, since the device can change under it (a
   * browser's mobile emulation).
   */
  function hintFor(nextState: TunerState): string {
    if (nextState === "denied") return text.deniedHelp;
    if (nextState === "active") return "";
    const isShowingPrompt = nextState === "starting" && !isMicrophoneAllowed;
    return isShowingPrompt && isIos() ? text.iosPermissionNote : text.privacy;
  }

  function setMicrophoneAllowed() {
    isMicrophoneAllowed = true;
  }

  function setPreset(preset: Preset) {
    stringItems = (preset.strings ?? []).map((midiNumber, index) => {
      const note = noteFromMidiNumber(midiNumber);
      const item = document.createElement("li");
      item.innerHTML = `<i aria-hidden="true"></i><span>${note.letter}<sub>${note.octave}</sub></span>`;
      item.dataset.label = `${text.stringLabel(index + 1)}, ${note.letter}${note.octave}`;
      item.setAttribute("aria-label", item.dataset.label);
      return item;
    });
    stringList.replaceChildren(...stringItems);
    clearReadout();
  }

  function clearReadout() {
    hero.classList.remove("has-note", "settled");
    deviationArc.setAttribute("d", "");
    noteElement.classList.add("empty");
    letterElement.textContent = "—";
    octaveElement.textContent = "";
    solfegeElement.textContent = state === "active" ? text.playString : "";
    frequencyElement.textContent = "";
    centsElement.textContent = "";
    readout.style.opacity = "";
    halo.style.strokeWidth = "";
    halo.style.opacity = "";
    for (const item of stringItems) item.classList.remove("active");
    currentNoteName = "";
  }

  function render(display: DisplayState, now: number) {
    renderHalo(display);
    renderStrings(display);

    if (!display.note) {
      if (hero.classList.contains("has-note")) clearReadout();
      solfegeElement.textContent = text.playString;
      return;
    }

    const wasSettled = hero.classList.contains("settled");
    hero.classList.add("has-note");
    hero.classList.toggle("settled", display.settled);
    if (display.settled && !wasSettled) {
      ring.animate([{ scale: 1 }, { scale: SETTLE_PULSE_SCALE }, { scale: 1 }], { duration: SETTLE_PULSE_DURATION });
    }

    const clampedCents = Math.max(-CENTS_AT_HALF_RING, Math.min(CENTS_AT_HALF_RING, display.cents));
    deviationArc.setAttribute("d", arcFromTop(clampedCents * DEGREES_PER_CENT));
    readout.style.opacity = String(HOLD_MIN_OPACITY + (1 - HOLD_MIN_OPACITY) * display.opacity);
    noteElement.classList.remove("empty");
    letterElement.textContent = display.note.letter;
    octaveElement.textContent = String(display.note.octave);
    solfegeElement.textContent = solfegeName(display.note, text.language);
    frequencyElement.textContent = display.frequency ? `${frequencyFormat.format(display.frequency)} Hz` : "";
    centsElement.textContent = `${formatSigned(display.cents, centsFormat)} ¢`;

    announce(display, now);
  }

  /** The halo is the volume indicator. */
  function renderHalo(display: DisplayState) {
    const loudness = loudnessBetween(display.level, DISPLAY.volumeGate, HALO_FULL_LEVEL);
    const opacity = display.isAudible ? HALO_MIN_OPACITY + loudness * HALO_EXTRA_OPACITY : HALO_MIN_OPACITY;
    halo.style.strokeWidth = String(HALO_MIN_WIDTH + loudness * HALO_EXTRA_WIDTH);
    halo.style.opacity = String(opacity);
  }

  function renderStrings(display: DisplayState) {
    stringItems.forEach((item, index) => {
      item.classList.toggle("active", index === display.stringIndex);
      const isTuned = display.tunedStrings.has(index);
      if (item.classList.contains("tuned") === isTuned) return;
      item.classList.toggle("tuned", isTuned);
      const label = item.dataset.label ?? "";
      item.setAttribute("aria-label", isTuned ? `${label}, ${text.stringTuned}` : label);
    });
  }

  /** Announces only when the note changes and stays, or when it settles. */
  function announce(display: DisplayState, now: number) {
    if (!display.note || display.status !== "reading") return;
    const noteName = `${display.note.letter}${display.note.octave}`;
    if (noteName !== currentNoteName) {
      currentNoteName = noteName;
      currentNoteSince = now;
    }
    if (now - currentNoteSince < ANNOUNCE_AFTER) return;
    const settledSuffix = display.settled ? `, ${text.inTune}` : "";
    const { letter, octave } = display.note;
    const spokenNote = text.spokenNote(letter, solfegeName(display.note, text.language), octave);
    const announcement = `${spokenNote}${settledSuffix}`;
    if (announcement === lastAnnouncement) return;
    lastAnnouncement = announcement;
    announcer.textContent = announcement;
  }

  return { setState, setMicrophoneAllowed, setPreset, render };
}

/** iPhone, iPod, or iPad (which reports itself as a Mac with a touch screen). */
function isIos(): boolean {
  const isIphoneOrIpod = /iPhone|iPod/.test(navigator.userAgent);
  const isIpad =
    /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return isIphoneOrIpod || isIpad;
}

/** Formats with an explicit sign and one decimal: "+3,2", "−1,0", or "0,0". */
function formatSigned(value: number, format: Intl.NumberFormat): string {
  const roundedToOneDecimal = Math.round(value * 10) / 10;
  if (roundedToOneDecimal === 0) return format.format(0);
  const sign = roundedToOneDecimal > 0 ? "+" : "−";
  return `${sign}${format.format(Math.abs(roundedToOneDecimal))}`;
}

/** Decibels relative to full scale: 0 dB is an RMS of 1, and every −20 dB is ten times quieter. */
function levelToDecibels(level: number): number {
  const DECIBELS_PER_DECADE = 20;
  return DECIBELS_PER_DECADE * Math.log10(level);
}

/** Where `level` sits between `quietLevel` (0) and `loudLevel` (1), measured in decibels and clamped. */
function loudnessBetween(level: number, quietLevel: number, loudLevel: number): number {
  if (level <= quietLevel) return 0;
  const decibelsAboveQuiet = levelToDecibels(level) - levelToDecibels(quietLevel);
  const decibelRange = levelToDecibels(loudLevel) - levelToDecibels(quietLevel);
  return Math.min(1, decibelsAboveQuiet / decibelRange);
}

function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / HALF_RING_DEGREES;
}

/** SVG path for an arc that starts at the top of the ring and runs clockwise for positive degrees. */
function arcFromTop(degrees: number): string {
  if (Math.abs(degrees) < MIN_ARC_DEGREES) return "";
  const radians = degreesToRadians(degrees);
  const startX = RING_CENTER;
  const startY = RING_CENTER - RING_RADIUS;
  const endX = RING_CENTER + RING_RADIUS * Math.sin(radians);
  const endY = RING_CENTER - RING_RADIUS * Math.cos(radians);
  const sweepFlag = degrees > 0 ? 1 : 0; // SVG: 1 draws clockwise
  const largeArcFlag = 0; // the arc never exceeds 180°
  const radii = `${RING_RADIUS} ${RING_RADIUS}`;
  return `M${startX} ${startY} A${radii} 0 ${largeArcFlag} ${sweepFlag} ${endX.toFixed(2)} ${endY.toFixed(2)}`;
}
