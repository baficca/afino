// Calibration aid, shown only with `?debug` in the address: the raw engine
// values before any gate, confirmation, or smoothing, so the thresholds can
// be tuned with a real instrument.

import { nearestNote } from "../dsp/notes";
import type { InputProcessing, PitchFrame } from "../pitch/types";
import { DISPLAY } from "../tuner/display";

/** How far back the quietest level is remembered, to estimate the room noise, in ms. */
const NOISE_FLOOR_WINDOW = 3000;
/** How many raw notes are listed, newest first. */
const RECENT_NOTES_SHOWN = 12;
/** Marks on the recent notes for readings the display throws away. */
const BELOW_GATE_MARK = "↓";
const DURING_ATTACK_MARK = "~";

export interface DebugOverlay {
  update(frame: PitchFrame, a4Frequency: number, inputProcessing: InputProcessing | null): void;
}

export function isDebugEnabled(): boolean {
  return new URLSearchParams(location.search).has("debug");
}

export function createDebugOverlay(): DebugOverlay {
  const panel = document.createElement("pre");
  panel.className = "debug-overlay";
  panel.setAttribute("aria-hidden", "true");
  document.body.append(panel);

  const recentLevels: { level: number; time: number }[] = [];
  const recentNotes: string[] = [];

  return {
    update(frame, a4Frequency, inputProcessing) {
      recentLevels.push({ level: frame.level, time: frame.time });
      while ((recentLevels[0]?.time ?? frame.time) < frame.time - NOISE_FLOOR_WINDOW) recentLevels.shift();
      const noiseFloor = Math.min(...recentLevels.map((entry) => entry.level));

      let rawNote = "—";
      if (frame.frequency !== null) {
        const reading = nearestNote(frame.frequency, a4Frequency);
        const roundedCents = Math.round(reading.cents);
        const sign = roundedCents > 0 ? "+" : "";
        rawNote = `${reading.note.letter}${reading.note.octave} ${sign}${roundedCents}¢`;
      }
      const rawNoteName = rawNote.split(" ")[0] ?? "";
      const isBelowGate = frame.level < DISPLAY.volumeGate;
      const isDuringAttack = frame.sinceOnset < DISPLAY.attackToSkip;
      const discardMark = isBelowGate ? BELOW_GATE_MARK : isDuringAttack ? DURING_ATTACK_MARK : "";
      recentNotes.unshift(frame.frequency === null ? "·" : `${discardMark}${rawNoteName}`);
      recentNotes.length = Math.min(recentNotes.length, RECENT_NOTES_SHOWN);

      const gateMark = frame.level >= DISPLAY.volumeGate ? "≥" : "<";
      panel.textContent = [
        `freq    ${frame.frequency?.toFixed(2) ?? "—"} Hz   ${rawNote}`,
        `conf    ${frame.confidence.toFixed(3)}`,
        `level   ${frame.level.toFixed(4)} ${gateMark} gate ${DISPLAY.volumeGate}`,
        `floor   ${noiseFloor.toFixed(4)}  (quietest in ${NOISE_FLOOR_WINDOW / 1000} s)`,
        `onset   ${frame.sinceOnset.toFixed(2)} s ago`,
        `recent  ${recentNotes.join(" ")}`,
        `        ${BELOW_GATE_MARK} below gate   ${DURING_ATTACK_MARK} during attack   (both ignored)`,
        `filters ${describeProcessing(inputProcessing)}`,
      ].join("\n");
    },
  };
}

/** "echoCancellation off · autoGainControl ON", with anything still on in capitals. */
function describeProcessing(inputProcessing: InputProcessing | null): string {
  if (!inputProcessing) return "—";
  const entries = Object.entries(inputProcessing);
  if (entries.length === 0) return "not reported by this browser";
  return entries.map(([name, isOn]) => `${name} ${isOn ? "ON" : "off"}`).join(" · ");
}
