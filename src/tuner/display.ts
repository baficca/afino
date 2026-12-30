// Display logic: turns raw pitch frames into what the tuner shows. Pure and
// driven by the frames' own timestamps, so it can be tested without a browser.
// See docs/pitch-detection.md.

import { type Note, nearestNote, nearestString, type Reading } from "../dsp/notes";
import type { PitchFrame } from "../pitch/types";
import type { Preset } from "./presets";

export const DISPLAY = {
  /**
   * Minimum signal level (RMS) for a reading to count. Measured with a phone
   * and a classical guitar: a quiet room sits around 0.001 and the high E,
   * the quietest string, around 0.017. This is 4× the room (about 12 dB
   * above it), leaving room for the note to decay before it's dropped.
   */
  volumeGate: 0.004,
  /**
   * Readings from the start of a sound are discarded, in seconds. Covers the
   * whole 85 ms analysis window, so the window no longer holds the silence or
   * the previous note from before the pluck.
   */
  attackToSkip: 0.1,
  /**
   * Consecutive readings of the same note needed before it's shown or takes
   * over from the current one (about 60 ms). A single stray reading (noise,
   * or a harmonic of a string ringing in sympathy) is ignored instead.
   */
  readingsToConfirmNote: 3,
  /** Half-width of the in-tune zone, in cents. */
  inTuneZone: 3,
  /** Extra cents allowed before leaving the settled state, so it doesn't flicker at the edge. */
  inTuneZoneHysteresis: 1,
  /** Time inside the zone before the interface settles, in ms. */
  settleAfter: 300,
  /** How long the last note stays visible without a reading, in ms. */
  holdDuration: 1500,
  /** How many readings the median looks at (about 190 ms). */
  medianWindowSize: 9,
  /** Weight of each new median in the moving average (0 = never moves, 1 = no smoothing). */
  movingAverageWeight: 0.15,
} as const;

export type DisplayStatus = "listening" | "reading" | "holding";

export interface DisplayState {
  status: DisplayStatus;
  note: Note | null;
  frequency: number | null;
  /** Smoothed deviation, in cents. */
  cents: number;
  settled: boolean;
  /** 1 while reading, fading to 0 while holding. */
  opacity: number;
  /** Index of the target string, or −1. */
  stringIndex: number;
  /** Strings that settled during this session (for the current preset and A4). */
  tunedStrings: ReadonlySet<number>;
  level: number;
  /** Whether the level is above the volume gate. */
  isAudible: boolean;
}

export interface DisplayModel {
  update(frame: PitchFrame): DisplayState;
  /** Clears the current note and the tuned strings (preset or A4 changed). */
  reset(): void;
}

export function createDisplayModel(getConfig: () => { preset: Preset; a4Frequency: number }): DisplayModel {
  let recentCents: number[] = [];
  let smoothedCents = 0;
  let lastReading: { reading: Reading; frequency: number; time: number } | null = null;
  let inZoneSince: number | null = null;
  let settled = false;
  let tunedStrings = new Set<number>();
  /** A different note that has been read in a row, waiting to be confirmed. */
  let candidate: { midiNumber: number; consecutiveReadings: number } | null = null;

  function clearNote() {
    recentCents = [];
    lastReading = null;
    inZoneSince = null;
    settled = false;
    candidate = null;
  }

  /** Whether a reading of a note other than the current one has now been confirmed. */
  function confirmsNewNote(midiNumber: number): boolean {
    if (candidate?.midiNumber === midiNumber) candidate.consecutiveReadings++;
    else candidate = { midiNumber, consecutiveReadings: 1 };
    return candidate.consecutiveReadings >= DISPLAY.readingsToConfirmNote;
  }

  function readFrequency(frequency: number): Reading {
    const { preset, a4Frequency } = getConfig();
    return preset.strings ? nearestString(frequency, preset.strings, a4Frequency) : nearestNote(frequency, a4Frequency);
  }

  return {
    reset() {
      clearNote();
      tunedStrings = new Set();
    },

    update(frame) {
      const isAudible = frame.level >= DISPLAY.volumeGate;
      const isPastAttack = frame.sinceOnset >= DISPLAY.attackToSkip;
      const acceptedFrequency = isAudible && isPastAttack ? frame.frequency : null;
      const acceptedReading = acceptedFrequency !== null ? readFrequency(acceptedFrequency) : null;

      // A reading of another note counts only once it repeats; until then it's ignored.
      let reading: Reading | null = null;
      let isNewNote = false;
      if (acceptedReading) {
        const isCurrentNote = lastReading?.reading.note.midiNumber === acceptedReading.note.midiNumber;
        isNewNote = !isCurrentNote && confirmsNewNote(acceptedReading.note.midiNumber);
        if (isCurrentNote || isNewNote) reading = acceptedReading;
      }
      if (!acceptedReading || reading) candidate = null;

      if (reading && acceptedFrequency !== null) {
        // A confirmed new note takes over without inheriting the old smoothing.
        if (isNewNote) {
          recentCents = [];
          inZoneSince = null;
          settled = false;
        }
        recentCents.push(reading.cents);
        if (recentCents.length > DISPLAY.medianWindowSize) recentCents.shift();
        const medianCents = median(recentCents);
        smoothedCents = isNewNote
          ? medianCents
          : smoothedCents + (medianCents - smoothedCents) * DISPLAY.movingAverageWeight;
        lastReading = { reading, frequency: acceptedFrequency, time: frame.time };

        const zoneLimit = DISPLAY.inTuneZone + (settled ? DISPLAY.inTuneZoneHysteresis : 0);
        if (Math.abs(smoothedCents) <= zoneLimit) {
          inZoneSince ??= frame.time;
          if (frame.time - inZoneSince >= DISPLAY.settleAfter) {
            settled = true;
            if (reading.stringIndex >= 0) tunedStrings.add(reading.stringIndex);
          }
        } else {
          inZoneSince = null;
          settled = false;
        }
      } else if (lastReading && frame.time - lastReading.time >= DISPLAY.holdDuration) {
        clearNote();
      }

      const isReading = reading !== null;
      const timeSinceLastReading = lastReading ? frame.time - lastReading.time : 0;
      const holdOpacity = Math.max(0, 1 - timeSinceLastReading / DISPLAY.holdDuration);
      return {
        status: isReading ? "reading" : lastReading ? "holding" : "listening",
        note: lastReading?.reading.note ?? null,
        frequency: lastReading?.frequency ?? null,
        cents: lastReading ? smoothedCents : 0,
        settled,
        opacity: isReading ? 1 : lastReading ? holdOpacity : 0,
        stringIndex: lastReading?.reading.stringIndex ?? -1,
        tunedStrings,
        level: frame.level,
        isAudible,
      };
    },
  };
}

function median(values: number[]): number {
  const sorted = [...values].sort((first, second) => first - second);
  const middleIndex = Math.floor(sorted.length / 2);
  const middle = sorted[middleIndex] as number;
  if (sorted.length % 2 === 1) return middle;
  const beforeMiddle = sorted[middleIndex - 1] as number;
  return (beforeMiddle + middle) / 2;
}
