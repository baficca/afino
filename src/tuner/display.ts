// Display logic (spec §2): turns raw pitch frames into what the tuner shows.
// Pure and driven by the frames' own timestamps, so it can be tested without
// a browser.

import { type Note, nearestNote, nearestString, type Reading } from "../dsp/notes";
import type { PitchFrame } from "../pitch/types";
import type { Preset } from "./presets";

export const DISPLAY = {
  /** Minimum signal level (RMS) for a reading to count. To calibrate in phase 2. */
  volumeGate: 0.01,
  /** Readings from the start of a sound are discarded, in seconds. */
  attackToSkip: 0.05,
  /** Half-width of the in-tune zone, in cents. */
  inTuneZone: 3,
  /** Extra cents allowed before leaving the settled state, so it doesn't flicker at the edge. */
  inTuneZoneHysteresis: 1,
  /** Time inside the zone before the interface settles, in ms. */
  settleAfter: 300,
  /** How long the last note stays visible without a reading, in ms. */
  holdDuration: 1500,
  /** How many readings the median looks at. */
  medianWindowSize: 5,
  /** Weight of each new median in the moving average (0 = never moves, 1 = no smoothing). */
  movingAverageWeight: 0.35,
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

  function clearNote() {
    recentCents = [];
    lastReading = null;
    inZoneSince = null;
    settled = false;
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
      const frequency = isAudible && isPastAttack ? frame.frequency : null;

      if (frequency !== null) {
        const reading = readFrequency(frequency);
        const isNewNote = !lastReading || lastReading.reading.note.midiNumber !== reading.note.midiNumber;
        // A new note takes over immediately, without inheriting the old smoothing.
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
        lastReading = { reading, frequency, time: frame.time };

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

      const isReading = frequency !== null;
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
