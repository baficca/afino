import { describe, expect, it } from "vitest";
import { ENGINE } from "../pitch/engine-settings";
import { PRESETS } from "../tuner/presets";
import {
  CENTS_PER_OCTAVE,
  centsBetween,
  frequencyOfMidiNumber,
  nearestNote,
  noteFromMidiNumber,
  parseNoteName,
} from "./notes";
import { harmonicWave, mix, pseudoRandomNoise } from "./test-signals";
import { createYinDetector } from "./yin";

const A4_FREQUENCY = 440;
const SAMPLE_RATES = [48000, 44100];
/** Largest acceptable error, in cents. Well inside the ±3 ¢ in-tune zone. */
const MAX_CENTS_ERROR = 0.5;
/** Each target is also tested slightly flat and sharp, so the answer isn't just snapped to the grid. */
const DETUNINGS_IN_CENTS = [-23, 0, 11.5];
/** Strength of harmonics 1, 2, 3…: the 2nd is twice as strong as the note, like a low nylon string. */
const DOMINANT_SECOND_HARMONIC = [0.5, 1, 0.45, 0.3, 0.18, 0.1];
const PURE_SINE = [1];

const presetTargetMidiNumbers = [...new Set(PRESETS.flatMap((preset) => preset.strings ?? []))].sort(
  (first, second) => first - second,
);

function createDetector(sampleRate: number) {
  return createYinDetector({
    bufferSize: ENGINE.bufferSize,
    sampleRate,
    minFrequency: ENGINE.minFrequency,
    maxFrequency: ENGINE.maxFrequency,
    threshold: ENGINE.yinThreshold,
    trackingThreshold: ENGINE.yinTrackingThreshold,
  });
}

const detune = (frequency: number, cents: number) => frequency * 2 ** (cents / CENTS_PER_OCTAVE);
const noteName = (midiNumber: number) => {
  const note = noteFromMidiNumber(midiNumber);
  return `${note.letter}${note.octave}`;
};

describe.each(SAMPLE_RATES)("yin at %i Hz", (sampleRate) => {
  const detector = createDetector(sampleRate);

  describe.each([
    ["pure sine", PURE_SINE],
    ["dominant 2nd harmonic", DOMINANT_SECOND_HARMONIC],
  ])("%s", (_waveName, harmonicStrengths) => {
    it.each(presetTargetMidiNumbers.map((midiNumber) => [noteName(midiNumber), midiNumber]))(
      "finds %s without octave errors",
      (_name, midiNumber) => {
        const targetFrequency = frequencyOfMidiNumber(midiNumber, A4_FREQUENCY);
        for (const detuning of DETUNINGS_IN_CENTS) {
          const playedFrequency = detune(targetFrequency, detuning);
          const result = detector.detect(
            harmonicWave(playedFrequency, harmonicStrengths, sampleRate, ENGINE.bufferSize),
          );

          expect(result.frequency).not.toBeNull();
          const detectedFrequency = result.frequency as number;
          expect(nearestNote(detectedFrequency, A4_FREQUENCY).note.midiNumber).toBe(midiNumber);
          expect(Math.abs(centsBetween(detectedFrequency, playedFrequency))).toBeLessThan(MAX_CENTS_ERROR);
          expect(result.confidence).toBeGreaterThan(1 - ENGINE.yinThreshold);
        }
      },
    );
  });

  it.each([[[0.15, 1, 0.2, 0.4]], [[0.1, 1, 0.2, 0.4]]])(
    "doesn't jump an octave up when the note is much weaker than its 2nd harmonic (%j)",
    (harmonicStrengths) => {
      // A thick nylon G string into a phone: these read as G4 without the octave check.
      const G3_FREQUENCY = frequencyOfMidiNumber(parseNoteName("G3"), A4_FREQUENCY);
      const result = detector.detect(harmonicWave(G3_FREQUENCY, harmonicStrengths, sampleRate, ENGINE.bufferSize));
      expect(nearestNote(result.frequency as number, A4_FREQUENCY).note.midiNumber).toBe(parseNoteName("G3"));
      expect(Math.abs(centsBetween(result.frequency as number, G3_FREQUENCY))).toBeLessThan(MAX_CENTS_ERROR);
    },
  );

  it("finds nothing in silence", () => {
    const result = detector.detect(new Float32Array(ENGINE.bufferSize));
    expect(result.frequency).toBeNull();
    expect(result.confidence).toBe(0);
  });

  it("finds nothing in noise", () => {
    const NOISE_AMPLITUDE = 0.3;
    const result = detector.detect(pseudoRandomNoise(NOISE_AMPLITUDE, ENGINE.bufferSize));
    expect(result.frequency).toBeNull();
  });

  it("matches the direct double-loop difference function", () => {
    const samples = harmonicWave(
      frequencyOfMidiNumber(presetTargetMidiNumbers[0] as number, A4_FREQUENCY),
      DOMINANT_SECOND_HARMONIC,
      sampleRate,
      ENGINE.bufferSize,
    );
    detector.detect(samples);
    const comparisonLength = ENGINE.bufferSize - detector.maxLag;
    const directDifference = (lag: number) => {
      let sum = 0;
      for (let index = 0; index < comparisonLength; index++) {
        const change = (samples[index] as number) - (samples[index + lag] as number);
        sum += change * change;
      }
      return sum;
    };
    // Rebuild the CMNDF from the direct difference and compare.
    let runningSum = 0;
    const CMNDF_TOLERANCE_DIGITS = 6;
    for (let lag = 1; lag <= detector.maxLag; lag++) {
      const difference = directDifference(lag);
      runningSum += difference;
      const expected = difference / (runningSum / lag);
      expect(detector.normalizedDifference[lag]).toBeCloseTo(expected, CMNDF_TOLERANCE_DIGITS);
    }
  });
});

describe("yin near an expected period", () => {
  const SAMPLE_RATE = 48000;
  const detector = createDetector(SAMPLE_RATE);
  const E4_FREQUENCY = frequencyOfMidiNumber(parseNoteName("E4"), A4_FREQUENCY);
  const A2_FREQUENCY = frequencyOfMidiNumber(parseNoteName("A2"), A4_FREQUENCY);
  /** A plucked string with its harmonics, and an open string ringing along at half its strength. */
  const PLUCKED_STRING_HARMONICS = [1, 0.5, 0.3];
  const SYMPATHETIC_STRING_HARMONICS = [0.4, 0.6, 0.5, 0.6];
  const SYMPATHETIC_AMPLITUDE = 0.25;
  /** Another starting phase, so the two strings don't start in step. */
  const SYMPATHETIC_PHASE = 1.1;
  /** Largest error with the other string ringing along, kept under the ±3 ¢ in-tune zone by step 5. */
  const MAX_MIXTURE_CENTS_ERROR = 2;

  const pluckedE4 = harmonicWave(E4_FREQUENCY, PLUCKED_STRING_HARMONICS, SAMPLE_RATE, ENGINE.bufferSize);
  const ringingA2 = harmonicWave(
    A2_FREQUENCY,
    SYMPATHETIC_STRING_HARMONICS,
    SAMPLE_RATE,
    ENGINE.bufferSize,
    SYMPATHETIC_AMPLITUDE,
    SYMPATHETIC_PHASE,
  );
  const e4PlusA2 = mix(pluckedE4, ringingA2);
  const e4Period = SAMPLE_RATE / E4_FREQUENCY;

  it("plain YIN reports the mixture's longer period", () => {
    // E4 + A2 only repeats at A2's period: this is the misreading being fixed.
    const plain = detector.detect(e4PlusA2);
    expect(nearestNote(plain.frequency as number, A4_FREQUENCY).note.midiNumber).toBe(parseNoteName("A2"));
  });

  it("finds the plucked string near its period", () => {
    detector.analyze(e4PlusA2);
    const near = detector.dipNear(e4Period);
    expect(near.frequency).not.toBeNull();
    expect(Math.abs(centsBetween(near.frequency as number, E4_FREQUENCY))).toBeLessThan(MAX_MIXTURE_CENTS_ERROR);
  });

  it("follows a string within a semitone of the expected period", () => {
    const QUARTER_TONE_SHARP = 50;
    const sharpE4 = detune(E4_FREQUENCY, QUARTER_TONE_SHARP);
    detector.analyze(harmonicWave(sharpE4, PURE_SINE, SAMPLE_RATE, ENGINE.bufferSize));
    const near = detector.dipNear(e4Period);
    expect(Math.abs(centsBetween(near.frequency as number, sharpE4))).toBeLessThan(MAX_CENTS_ERROR);
  });

  it("finds nothing when no string is near the expected period", () => {
    const onlyA2 = harmonicWave(A2_FREQUENCY, PURE_SINE, SAMPLE_RATE, ENGINE.bufferSize);
    detector.analyze(onlyA2);
    expect(detector.dipNear(e4Period).frequency).toBeNull();
  });
});
