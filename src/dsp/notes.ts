// Converts between frequencies (Hz) and musical notes, in scientific pitch
// notation (E2 = 82.41 Hz), with a configurable A4 reference. Sharps only.
//
// Internally a note is identified by its MIDI number: an integer that counts
// semitones, where C4 (middle C) is 60 and A4 is 69. Moving one semitone up
// adds 1; moving one octave up adds 12. It makes note math plain arithmetic.
//
// Equal temperament: each semitone multiplies the frequency by 2^(1/12), so
// twelve semitones (one octave) double it. A cent is 1/100 of a semitone.

import type { Language } from "../i18n/language";

export const SEMITONES_PER_OCTAVE = 12;
export const CENTS_PER_SEMITONE = 100;
export const CENTS_PER_OCTAVE = SEMITONES_PER_OCTAVE * CENTS_PER_SEMITONE;
/** One semitone up multiplies the frequency by this (about 1.0595). */
export const SEMITONE_RATIO = 2 ** (1 / SEMITONES_PER_OCTAVE);

/** MIDI number of A4, the note the reference frequency is tuned to. */
const A4_MIDI_NUMBER = 69;
/** MIDI number 0 is C in octave −1, so octave numbers are shifted by one. */
const MIDI_OCTAVE_OFFSET = 1;

/** Note names inside one octave, starting from C. */
const LETTER_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"] as const;
/** Fixed-do solfège: accented in Portuguese, plain in English. */
const SOLFEGE_NAMES: Record<Language, readonly string[]> = {
  pt: ["Dó", "Dó♯", "Ré", "Ré♯", "Mi", "Fá", "Fá♯", "Sol", "Sol♯", "Lá", "Lá♯", "Si"],
  en: ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"],
};
/** Semitones from C up to each natural note. */
const SEMITONES_FROM_C: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export interface Note {
  midiNumber: number;
  /** Letter name, with ♯ when sharp (e.g. "C♯"). */
  letter: string;
  octave: number;
}

export function noteFromMidiNumber(midiNumber: number): Note {
  return {
    midiNumber,
    letter: LETTER_NAMES[positionInOctave(midiNumber)] as string,
    octave: Math.floor(midiNumber / SEMITONES_PER_OCTAVE) - MIDI_OCTAVE_OFFSET,
  };
}

/** Solfège name of a note (e.g. "Dó♯" in Portuguese, "Do♯" in English). */
export function solfegeName(note: Note, language: Language): string {
  return SOLFEGE_NAMES[language][positionInOctave(note.midiNumber)] as string;
}

/** Semitones above the C that starts the note's octave (0–11). */
function positionInOctave(midiNumber: number): number {
  // Modulo that stays positive for negative numbers too.
  return ((midiNumber % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
}

/** Parses a name like "E2", "C#4", or "B0" into a MIDI number. */
export function parseNoteName(name: string): number {
  const match = /^([A-G])(#?)(-?\d)$/.exec(name);
  if (!match) throw new Error(`Invalid note name: ${name}`);
  const [, naturalLetter = "", sharpSign, octave] = match;
  const octaveStart = (Number(octave) + MIDI_OCTAVE_OFFSET) * SEMITONES_PER_OCTAVE;
  const sharpSemitone = sharpSign ? 1 : 0;
  return octaveStart + (SEMITONES_FROM_C[naturalLetter] ?? 0) + sharpSemitone;
}

/** Frequency of a note, given how A4 is tuned. */
export function frequencyOfMidiNumber(midiNumber: number, a4Frequency: number): number {
  const semitonesFromA4 = midiNumber - A4_MIDI_NUMBER;
  return a4Frequency * 2 ** (semitonesFromA4 / SEMITONES_PER_OCTAVE);
}

/** How many cents `frequency` sits above (+) or below (−) `referenceFrequency`. */
export function centsBetween(frequency: number, referenceFrequency: number): number {
  const octavesApart = Math.log2(frequency / referenceFrequency);
  return octavesApart * CENTS_PER_OCTAVE;
}

export interface Reading {
  note: Note;
  /** Deviation from the target note, in cents. */
  cents: number;
  /** Index of the matched preset string, or −1 in chromatic mode. */
  stringIndex: number;
}

/** The closest chromatic note to a frequency, and how far off it is. */
export function nearestNote(frequency: number, a4Frequency: number): Reading {
  // Same as the MIDI number, but with a fractional part for the deviation.
  const semitonesFromA4 = centsBetween(frequency, a4Frequency) / CENTS_PER_SEMITONE;
  const exactMidiNumber = A4_MIDI_NUMBER + semitonesFromA4;
  const nearestMidiNumber = Math.round(exactMidiNumber);
  return {
    note: noteFromMidiNumber(nearestMidiNumber),
    cents: (exactMidiNumber - nearestMidiNumber) * CENTS_PER_SEMITONE,
    stringIndex: -1,
  };
}

/** The preset string closest to a frequency (measured in cents), and how far off it is. */
export function nearestString(frequency: number, stringMidiNumbers: readonly number[], a4Frequency: number): Reading {
  let smallestDeviation = Number.POSITIVE_INFINITY;
  let closestIndex = -1;
  stringMidiNumbers.forEach((midiNumber, index) => {
    const deviation = centsBetween(frequency, frequencyOfMidiNumber(midiNumber, a4Frequency));
    if (Math.abs(deviation) < Math.abs(smallestDeviation)) {
      smallestDeviation = deviation;
      closestIndex = index;
    }
  });
  if (closestIndex < 0) throw new Error("nearestString needs at least one string");
  return {
    note: noteFromMidiNumber(stringMidiNumbers[closestIndex] as number),
    cents: smallestDeviation,
    stringIndex: closestIndex,
  };
}
