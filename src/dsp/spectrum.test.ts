import { describe, expect, it } from "vitest";
import { ENGINE } from "../pitch/engine-settings";
import { PRESETS } from "../tuner/presets";
import { centsBetween, frequencyOfMidiNumber, noteFromMidiNumber, parseNoteName, SEMITONES_PER_OCTAVE } from "./notes";
import { createSpectrumAnalyzer } from "./spectrum";
import { harmonicWave } from "./test-signals";

const SAMPLE_RATE = 48000;
const A4_FREQUENCY = 440;
/** Largest acceptable distance between the tallest peak and the frequency played, in cents. */
const MAX_PEAK_CENTS_ERROR = 10;
/** Amplitude of the test sine, which the spectrum's peak should report. */
const SINE_AMPLITUDE = 0.5;
/** The peak's height may differ from the amplitude by this much (the frequency rarely falls exactly on a bin). */
const PEAK_HEIGHT_TOLERANCE = 0.05;
const PURE_SINE = [1];
/** Strength of harmonics 1, 2, 3…: the 2nd is twice as strong as the note, like a low nylon string. */
const DOMINANT_SECOND_HARMONIC = [0.5, 1, 0.45, 0.3, 0.18, 0.1];

const presetTargetMidiNumbers = [...new Set(PRESETS.flatMap((preset) => preset.strings ?? []))].sort(
  (first, second) => first - second,
);
const noteName = (midiNumber: number) => {
  const note = noteFromMidiNumber(midiNumber);
  return `${note.letter}${note.octave}`;
};

function createAnalyzer() {
  return createSpectrumAnalyzer({
    bufferSize: ENGINE.bufferSize,
    sampleRate: SAMPLE_RATE,
    maxFrequency: ENGINE.maxFrequency,
    zeroPaddingFactor: ENGINE.spectrumZeroPadding,
  });
}

function tallestPeakOf(frequency: number, harmonicStrengths: number[]) {
  const analyzer = createAnalyzer();
  analyzer.analyze(harmonicWave(frequency, harmonicStrengths, SAMPLE_RATE, ENGINE.bufferSize, SINE_AMPLITUDE));
  return analyzer.tallestPeak(ENGINE.minFrequency);
}

describe("spectrum", () => {
  it("spaces its entries by the sample rate over the padded FFT size", () => {
    const analyzer = createAnalyzer();
    const fftSize = ENGINE.bufferSize * ENGINE.spectrumZeroPadding;
    expect(analyzer.binWidth).toBeCloseTo(SAMPLE_RATE / fftSize);
    const lastFrequency = (analyzer.magnitudes.length - 1) * analyzer.binWidth;
    expect(lastFrequency).toBeLessThanOrEqual(ENGINE.maxFrequency);
    expect(lastFrequency + analyzer.binWidth).toBeGreaterThan(ENGINE.maxFrequency);
  });

  it("peaks at a sine's amplitude", () => {
    const analyzer = createAnalyzer();
    const frequency = frequencyOfMidiNumber(parseNoteName("A3"), A4_FREQUENCY);
    analyzer.analyze(harmonicWave(frequency, PURE_SINE, SAMPLE_RATE, ENGINE.bufferSize, SINE_AMPLITUDE));
    const tallestMagnitude = Math.max(...analyzer.magnitudes);
    expect(Math.abs(tallestMagnitude - SINE_AMPLITUDE)).toBeLessThan(PEAK_HEIGHT_TOLERANCE);
  });

  it.each(presetTargetMidiNumbers.map((midiNumber) => [noteName(midiNumber), midiNumber]))(
    "finds a pure sine at %s",
    (_name, midiNumber) => {
      const playedFrequency = frequencyOfMidiNumber(midiNumber, A4_FREQUENCY);
      const peakFrequency = tallestPeakOf(playedFrequency, PURE_SINE);
      expect(peakFrequency).not.toBeNull();
      expect(Math.abs(centsBetween(peakFrequency as number, playedFrequency))).toBeLessThan(MAX_PEAK_CENTS_ERROR);
    },
  );

  // The mistake the "Compare with FFT" tab shows: the tallest peak is the 2nd harmonic.
  it.each(
    presetTargetMidiNumbers
      .filter(
        (midiNumber) => frequencyOfMidiNumber(midiNumber + SEMITONES_PER_OCTAVE, A4_FREQUENCY) < ENGINE.maxFrequency,
      )
      .map((midiNumber) => [noteName(midiNumber), midiNumber]),
  )("answers an octave too high for %s with a dominant 2nd harmonic", (_name, midiNumber) => {
    const playedFrequency = frequencyOfMidiNumber(midiNumber, A4_FREQUENCY);
    const secondHarmonicFrequency = 2 * playedFrequency;
    const peakFrequency = tallestPeakOf(playedFrequency, DOMINANT_SECOND_HARMONIC);
    expect(peakFrequency).not.toBeNull();
    expect(Math.abs(centsBetween(peakFrequency as number, secondHarmonicFrequency))).toBeLessThan(MAX_PEAK_CENTS_ERROR);
  });

  it("reports no peak in silence", () => {
    const analyzer = createAnalyzer();
    analyzer.analyze(new Float32Array(ENGINE.bufferSize));
    expect(analyzer.tallestPeak(ENGINE.minFrequency)).toBeNull();
  });
});
