import { describe, expect, it } from "vitest";
import { centsBetween, frequencyOfMidiNumber, nearestNote, parseNoteName } from "../dsp/notes";
import { harmonicWave, mix } from "../dsp/test-signals";
import { createYinDetector } from "../dsp/yin";
import { ENGINE } from "./engine-settings";
import { createPeriodTracker } from "./period-tracker";

const SAMPLE_RATE = 48000;
const A4_FREQUENCY = 440;
const PLUCKED_STRING_HARMONICS = [1, 0.5, 0.3];
/** An open string ringing in sympathy, at half the plucked string's strength. */
const SYMPATHETIC_STRING_HARMONICS = [0.4, 0.6, 0.5, 0.6];
const PLUCKED_AMPLITUDE = 0.5;
const SYMPATHETIC_AMPLITUDE = 0.25;
const SYMPATHETIC_PHASE = 1.1;
/**
 * Largest acceptable error with another string ringing along, in cents.
 * Measuring at the last repetition keeps it under the ±3 ¢ in-tune zone.
 */
const MAX_CENTS_ERROR = 2;

/** Moments in a pluck's life, in seconds since it started. */
const DURING_ATTACK = ENGINE.trackingStartsAfter / 2;
const JUST_AFTER_ATTACK = ENGINE.trackingStartsAfter + 0.05;
const WHILE_RINGING = 1;

const frequencyOf = (noteName: string) => frequencyOfMidiNumber(parseNoteName(noteName), A4_FREQUENCY);
const pluck = (noteName: string) =>
  harmonicWave(frequencyOf(noteName), PLUCKED_STRING_HARMONICS, SAMPLE_RATE, ENGINE.bufferSize, PLUCKED_AMPLITUDE);
const ringingAlong = (noteName: string) =>
  harmonicWave(
    frequencyOf(noteName),
    SYMPATHETIC_STRING_HARMONICS,
    SAMPLE_RATE,
    ENGINE.bufferSize,
    SYMPATHETIC_AMPLITUDE,
    SYMPATHETIC_PHASE,
  );
const noteNameOf = (frequency: number | null) => {
  if (frequency === null) return null;
  const { note } = nearestNote(frequency, A4_FREQUENCY);
  return `${note.letter}${note.octave}`;
};

function createTracker() {
  const detector = createYinDetector({
    bufferSize: ENGINE.bufferSize,
    sampleRate: SAMPLE_RATE,
    minFrequency: ENGINE.minFrequency,
    maxFrequency: ENGINE.maxFrequency,
    threshold: ENGINE.yinThreshold,
    trackingThreshold: ENGINE.yinTrackingThreshold,
  });
  return createPeriodTracker(detector, {
    trackingStartsAfter: ENGINE.trackingStartsAfter,
    multiplePeriodTolerance: ENGINE.multiplePeriodTolerance,
  });
}

describe("period tracker", () => {
  it.each([
    // E4 is the 3rd harmonic of A2; alone, the mixture reads as A2.
    ["E4", "A2"],
    // G3's 3rd harmonic is D3's 4th; alone, the mixture reads an octave or more below G3.
    ["G3", "D3"],
  ])("keeps following %s while %s rings along", (pluckedNote, sympatheticNote) => {
    const tracker = createTracker();
    tracker.detect(pluck(pluckedNote), JUST_AFTER_ATTACK);
    const result = tracker.detect(mix(pluck(pluckedNote), ringingAlong(sympatheticNote)), WHILE_RINGING);
    expect(noteNameOf(result.frequency)).toBe(pluckedNote);
    const centsError = centsBetween(result.frequency as number, frequencyOf(pluckedNote));
    expect(Math.abs(centsError)).toBeLessThan(MAX_CENTS_ERROR);
  });

  it("drops the mixture once the plucked string has faded", () => {
    const tracker = createTracker();
    tracker.detect(pluck("E4"), JUST_AFTER_ATTACK);
    // Only A2 is left: its period is three times E4's.
    const result = tracker.detect(ringingAlong("A2"), WHILE_RINGING);
    expect(result.frequency).toBeNull();
  });

  it("starts over on a new pluck", () => {
    const tracker = createTracker();
    tracker.detect(pluck("E4"), JUST_AFTER_ATTACK);
    tracker.detect(pluck("A2"), DURING_ATTACK);
    const result = tracker.detect(pluck("A2"), JUST_AFTER_ATTACK);
    expect(noteNameOf(result.frequency)).toBe("A2");
  });

  it("switches to an unrelated string even without a clear pluck", () => {
    const tracker = createTracker();
    tracker.detect(pluck("E4"), JUST_AFTER_ATTACK);
    // D3's period isn't a whole multiple of E4's, so it's a new note, not a mixture.
    const result = tracker.detect(pluck("D3"), WHILE_RINGING);
    expect(noteNameOf(result.frequency)).toBe("D3");
  });

  it("moves to a new string played while the old one still rings", () => {
    const tracker = createTracker();
    tracker.detect(pluck("B3"), JUST_AFTER_ATTACK);
    // E4 played without a pluck being noticed, while B3 still rings at half its
    // volume. E4 and B3 (4:3) together repeat at 82.4 Hz, a multiple of B3's
    // period, and B3 is no longer clear in it.
    const HALF_PLUCKED_AMPLITUDE = PLUCKED_AMPLITUDE / 2;
    const stillRingingB3 = harmonicWave(
      frequencyOf("B3"),
      PLUCKED_STRING_HARMONICS,
      SAMPLE_RATE,
      ENGINE.bufferSize,
      HALF_PLUCKED_AMPLITUDE,
      SYMPATHETIC_PHASE,
    );
    const result = tracker.detect(mix(pluck("E4"), stillRingingB3), WHILE_RINGING);
    expect(noteNameOf(result.frequency)).toBe("E4");
  });

  it("lets go of a multiple of the real period", () => {
    const tracker = createTracker();
    // Locked on A2, whose period is three times E4's: E4 lines up there too.
    tracker.detect(pluck("A2"), JUST_AFTER_ATTACK);
    const result = tracker.detect(pluck("E4"), WHILE_RINGING);
    expect(noteNameOf(result.frequency)).toBe("E4");
  });

  it("keeps a low string whose 2nd harmonic is stronger than the note", () => {
    const DOMINANT_SECOND_HARMONIC = [0.5, 1, 0.45, 0.3, 0.18, 0.1];
    const a2 = harmonicWave(frequencyOf("A2"), DOMINANT_SECOND_HARMONIC, SAMPLE_RATE, ENGINE.bufferSize);
    const tracker = createTracker();
    tracker.detect(a2, JUST_AFTER_ATTACK);
    const result = tracker.detect(a2, WHILE_RINGING);
    expect(noteNameOf(result.frequency)).toBe("A2");
  });

  it("doesn't lock in during the attack", () => {
    const tracker = createTracker();
    // An unstable attack reading E4 must not stop A2 from being read afterwards.
    tracker.detect(pluck("E4"), DURING_ATTACK);
    const result = tracker.detect(pluck("A2"), JUST_AFTER_ATTACK);
    expect(noteNameOf(result.frequency)).toBe("A2");
  });

  it("says when the dip was picked by following the string", () => {
    const tracker = createTracker();
    const afterAttack = tracker.detect(pluck("E4"), JUST_AFTER_ATTACK);
    expect(afterAttack.followsString).toBe(false);
    const whileRinging = tracker.detect(mix(pluck("E4"), ringingAlong("A2")), WHILE_RINGING);
    expect(whileRinging.followsString).toBe(true);
    const duringNextAttack = tracker.detect(pluck("A2"), DURING_ATTACK);
    expect(duringNextAttack.followsString).toBe(false);
  });
});
