import { describe, expect, it } from "vitest";
import { createFft } from "./fft";

const SIZE = 64;
const TOLERANCE_DIGITS = 9;

/** The textbook N² Fourier transform, used as the reference. */
function slowFourierTransform(real: Float64Array, imaginary: Float64Array) {
  const size = real.length;
  const spectrumReal = new Float64Array(size);
  const spectrumImaginary = new Float64Array(size);
  for (let frequencyIndex = 0; frequencyIndex < size; frequencyIndex++) {
    let sumReal = 0;
    let sumImaginary = 0;
    for (let sampleIndex = 0; sampleIndex < size; sampleIndex++) {
      const angle = (-2 * Math.PI * frequencyIndex * sampleIndex) / size;
      const sampleReal = real[sampleIndex] as number;
      const sampleImaginary = imaginary[sampleIndex] as number;
      sumReal += sampleReal * Math.cos(angle) - sampleImaginary * Math.sin(angle);
      sumImaginary += sampleReal * Math.sin(angle) + sampleImaginary * Math.cos(angle);
    }
    spectrumReal[frequencyIndex] = sumReal;
    spectrumImaginary[frequencyIndex] = sumImaginary;
  }
  return { spectrumReal, spectrumImaginary };
}

/** Deterministic pseudo-random values in −1…1, so failures are reproducible. */
function pseudoRandomSignal(size: number, seed: number): Float64Array {
  const MULTIPLIER = 1103515245;
  const INCREMENT = 12345;
  const MODULUS = 2 ** 31;
  const values = new Float64Array(size);
  let state = seed;
  for (let index = 0; index < size; index++) {
    state = (state * MULTIPLIER + INCREMENT) % MODULUS;
    values[index] = (state / MODULUS) * 2 - 1;
  }
  return values;
}

describe("fft", () => {
  it("rejects sizes that aren't powers of two", () => {
    expect(() => createFft(100)).toThrow();
  });

  it("turns an impulse into a flat spectrum", () => {
    const real = new Float64Array(SIZE);
    const imaginary = new Float64Array(SIZE);
    real[0] = 1;
    createFft(SIZE).forward(real, imaginary);
    for (let index = 0; index < SIZE; index++) {
      expect(real[index]).toBeCloseTo(1, TOLERANCE_DIGITS);
      expect(imaginary[index]).toBeCloseTo(0, TOLERANCE_DIGITS);
    }
  });

  it("puts a sine wave in its own frequency bin", () => {
    const CYCLES_IN_WINDOW = 5;
    const real = new Float64Array(SIZE);
    const imaginary = new Float64Array(SIZE);
    for (let index = 0; index < SIZE; index++) real[index] = Math.cos((2 * Math.PI * CYCLES_IN_WINDOW * index) / SIZE);
    createFft(SIZE).forward(real, imaginary);
    const magnitudes = Array.from(real, (value, index) => Math.hypot(value, imaginary[index] as number));
    // A real cosine shows up at +5 and its mirror −5 (= SIZE − 5), each with half the energy.
    const halfOfSize = SIZE / 2;
    expect(magnitudes[CYCLES_IN_WINDOW]).toBeCloseTo(halfOfSize, TOLERANCE_DIGITS);
    expect(magnitudes[SIZE - CYCLES_IN_WINDOW]).toBeCloseTo(halfOfSize, TOLERANCE_DIGITS);
    const otherBinsTotal = magnitudes.reduce(
      (sum, magnitude, index) =>
        index === CYCLES_IN_WINDOW || index === SIZE - CYCLES_IN_WINDOW ? sum : sum + magnitude,
      0,
    );
    expect(otherBinsTotal).toBeCloseTo(0, TOLERANCE_DIGITS);
  });

  it("matches the slow Fourier transform on an arbitrary complex signal", () => {
    const real = pseudoRandomSignal(SIZE, 1);
    const imaginary = pseudoRandomSignal(SIZE, 2);
    const { spectrumReal, spectrumImaginary } = slowFourierTransform(real, imaginary);
    createFft(SIZE).forward(real, imaginary);
    for (let index = 0; index < SIZE; index++) {
      expect(real[index]).toBeCloseTo(spectrumReal[index] as number, TOLERANCE_DIGITS);
      expect(imaginary[index]).toBeCloseTo(spectrumImaginary[index] as number, TOLERANCE_DIGITS);
    }
  });

  it("gets the original signal back with the inverse transform", () => {
    const originalReal = pseudoRandomSignal(SIZE, 3);
    const originalImaginary = pseudoRandomSignal(SIZE, 4);
    const real = originalReal.slice();
    const imaginary = originalImaginary.slice();
    const fft = createFft(SIZE);
    fft.forward(real, imaginary);
    fft.inverse(real, imaginary);
    for (let index = 0; index < SIZE; index++) {
      expect(real[index]).toBeCloseTo(originalReal[index] as number, TOLERANCE_DIGITS);
      expect(imaginary[index]).toBeCloseTo(originalImaginary[index] as number, TOLERANCE_DIGITS);
    }
  });
});
