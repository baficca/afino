import { describe, expect, it } from "vitest";
import {
  CENTS_PER_OCTAVE,
  frequencyOfMidiNumber,
  nearestNote,
  nearestString,
  noteFromMidiNumber,
  parseNoteName,
  solfegeName,
} from "./notes";

const A3_MIDI_NUMBER = 57;
const E2_FREQUENCY = 82.41;

describe("notes", () => {
  it("parses scientific pitch names into MIDI numbers", () => {
    expect(parseNoteName("A4")).toBe(69);
    expect(parseNoteName("E2")).toBe(40);
    expect(parseNoteName("B0")).toBe(23);
    expect(parseNoteName("C#4")).toBe(61);
  });

  it("names notes with letters and sharps", () => {
    expect(noteFromMidiNumber(40)).toEqual({ midiNumber: 40, letter: "E", octave: 2 });
    expect(noteFromMidiNumber(61)).toMatchObject({ letter: "C♯", octave: 4 });
  });

  it("names solfège with accents in Portuguese and without in English", () => {
    const cSharp4 = noteFromMidiNumber(parseNoteName("C#4"));
    const a2 = noteFromMidiNumber(parseNoteName("A2"));
    expect(solfegeName(cSharp4, "pt")).toBe("Dó♯");
    expect(solfegeName(cSharp4, "en")).toBe("Do♯");
    expect(solfegeName(a2, "pt")).toBe("Lá");
    expect(solfegeName(a2, "en")).toBe("La");
  });

  it("converts to frequency with a configurable A4", () => {
    expect(frequencyOfMidiNumber(parseNoteName("E2"), 440)).toBeCloseTo(E2_FREQUENCY, 2);
    expect(frequencyOfMidiNumber(parseNoteName("A4"), 442)).toBe(442);
  });

  it("finds the nearest chromatic note and its deviation", () => {
    const tenCentsSharp = 2 ** (10 / CENTS_PER_OCTAVE);
    const reading = nearestNote(frequencyOfMidiNumber(A3_MIDI_NUMBER, 440) * tenCentsSharp, 440);
    expect(reading.note.letter).toBe("A");
    expect(reading.note.octave).toBe(3);
    expect(reading.cents).toBeCloseTo(10, 6);
  });

  it("respects A4 calibration", () => {
    expect(nearestNote(442, 442).cents).toBeCloseTo(0, 6);
    expect(nearestNote(440, 442).cents).toBeCloseTo(-7.85, 1);
  });

  it("picks the nearest preset string in cents", () => {
    const guitarStrings = ["E2", "A2", "D3", "G3", "B3", "E4"].map(parseNoteName);
    // 100 Hz sits between E2 (82.4 Hz) and A2 (110 Hz), closer to A2 in cents
    const reading = nearestString(100, guitarStrings, 440);
    expect(reading.stringIndex).toBe(1);
    expect(reading.cents).toBeLessThan(0);
  });
});
