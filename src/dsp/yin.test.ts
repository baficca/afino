import { describe, expect, it } from "vitest";
import { ENGINE } from "../pitch/engine-settings";
import { PRESETS } from "../tuner/presets";
import { CENTS_PER_OCTAVE, centsBetween, frequencyOfMidiNumber, nearestNote, noteFromMidiNumber } from "./notes";
import { createYinDetector } from "./yin";

const A4_FREQUENCY = 440;
const SAMPLE_RATES = [48000, 44100];
/** Largest acceptable error, in cents. Well inside the ±3 ¢ in-tune zone. */
const MAX_CENTS_ERROR = 0.5;
/** Each target is also tested slightly flat and sharp, so the answer isn't just snapped to the grid. */
const DETUNINGS_IN_CENTS = [-23, 0, 11.5];
const AMPLITUDE = 0.5;
/** Strength of harmonics 1, 2, 3…: the 2nd is twice as strong as the note, like a low nylon string. */
const DOMINANT_SECOND_HARMONIC = [0.5, 1, 0.45, 0.3, 0.18, 0.1];
const PURE_SINE = [1];
/** Starting phase, so the window doesn't always begin at a zero crossing. */
const STARTING_PHASE = 0.7;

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
  });
}

/** A window of a periodic wave made of the given harmonics, scaled to AMPLITUDE at its loudest. */
function synthesize(frequency: number, harmonicStrengths: number[], sampleRate: number): Float32Array {
  const samples = new Float32Array(ENGINE.bufferSize);
  const strengthsTotal = harmonicStrengths.reduce((sum, strength) => sum + strength, 0);
  for (let index = 0; index < samples.length; index++) {
    const phase = STARTING_PHASE + (2 * Math.PI * frequency * index) / sampleRate;
    let tone = 0;
    harmonicStrengths.forEach((strength, harmonicIndex) => {
      const harmonicNumber = harmonicIndex + 1;
      tone += strength * Math.sin(harmonicNumber * phase);
    });
    samples[index] = (tone / strengthsTotal) * AMPLITUDE;
  }
  return samples;
}

/** Deterministic noise in −amplitude…amplitude. */
function pseudoRandomNoise(amplitude: number): Float32Array {
  const MULTIPLIER = 1103515245;
  const INCREMENT = 12345;
  const MODULUS = 2 ** 31;
  const samples = new Float32Array(ENGINE.bufferSize);
  let state = 1;
  for (let index = 0; index < samples.length; index++) {
    state = (state * MULTIPLIER + INCREMENT) % MODULUS;
    samples[index] = ((state / MODULUS) * 2 - 1) * amplitude;
  }
  return samples;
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
          const result = detector.detect(synthesize(playedFrequency, harmonicStrengths, sampleRate));

          expect(result.frequency).not.toBeNull();
          const detectedFrequency = result.frequency as number;
          expect(nearestNote(detectedFrequency, A4_FREQUENCY).note.midiNumber).toBe(midiNumber);
          expect(Math.abs(centsBetween(detectedFrequency, playedFrequency))).toBeLessThan(MAX_CENTS_ERROR);
          expect(result.confidence).toBeGreaterThan(1 - ENGINE.yinThreshold);
        }
      },
    );
  });

  it("finds nothing in silence", () => {
    const result = detector.detect(new Float32Array(ENGINE.bufferSize));
    expect(result.frequency).toBeNull();
    expect(result.confidence).toBe(0);
  });

  it("finds nothing in noise", () => {
    const NOISE_AMPLITUDE = 0.3;
    const result = detector.detect(pseudoRandomNoise(NOISE_AMPLITUDE));
    expect(result.frequency).toBeNull();
  });

  it("matches the direct double-loop difference function", () => {
    const samples = synthesize(
      frequencyOfMidiNumber(presetTargetMidiNumbers[0] as number, A4_FREQUENCY),
      DOMINANT_SECOND_HARMONIC,
      sampleRate,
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
