import { describe, expect, it } from "vitest";
import { createSpectrumAnalyzer } from "../dsp/spectrum";
import { harmonicWave } from "../dsp/test-signals";
import { BAR_COUNT, barHeightsOfSpectrum, CROWN_MAX_FREQUENCY } from "./crown-spectrum";

const SAMPLE_RATE = 48_000;
const BUFFER_SIZE = 4096;
const BOTTOM_BAR = BAR_COUNT / 2;

function barHeightsOf(samples: Float32Array): Float32Array {
  const analyzer = createSpectrumAnalyzer({
    bufferSize: BUFFER_SIZE,
    sampleRate: SAMPLE_RATE,
    maxFrequency: CROWN_MAX_FREQUENCY,
    zeroPaddingFactor: 1,
  });
  analyzer.analyze(samples);
  const heights = new Float32Array(BAR_COUNT);
  barHeightsOfSpectrum(analyzer, heights);
  return heights;
}

const sine = (frequency: number, amplitude = 0.1) => harmonicWave(frequency, [1], SAMPLE_RATE, BUFFER_SIZE, amplitude);

/** Bars between the bottom of the ring and the tallest bar. */
function tallestBarFromBottom(heights: Float32Array): number {
  return Math.abs(heights.indexOf(Math.max(...heights)) - BOTTOM_BAR);
}

describe("barHeightsOfSpectrum", () => {
  it("has no bars in silence", () => {
    expect(Math.max(...barHeightsOf(new Float32Array(BUFFER_SIZE)))).toBe(0);
  });

  it("is the same on the left and on the right", () => {
    const heights = barHeightsOf(sine(200));
    for (let bar = 1; bar < BOTTOM_BAR; bar++) expect(heights[bar]).toBeCloseTo(heights[BAR_COUNT - bar] as number);
  });

  it("puts lows at the bottom and highs at the top", () => {
    const low = tallestBarFromBottom(barHeightsOf(sine(82)));
    const middle = tallestBarFromBottom(barHeightsOf(sine(330)));
    const high = tallestBarFromBottom(barHeightsOf(sine(3000)));
    expect(low).toBeLessThan(middle);
    expect(middle).toBeLessThan(high);
  });

  it("grows with the volume", () => {
    expect(Math.max(...barHeightsOf(sine(200, 0.01)))).toBeLessThan(Math.max(...barHeightsOf(sine(200, 0.05))));
  });
});
