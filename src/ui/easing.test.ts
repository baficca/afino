import { describe, expect, it } from "vitest";
import { fractionCovered, smoothStep } from "./easing";

describe("fractionCovered", () => {
  const FRACTION_PER_FRAME = 0.16;

  it("is the given fraction after one reference frame", () => {
    expect(fractionCovered(FRACTION_PER_FRAME, 1)).toBeCloseTo(FRACTION_PER_FRAME);
  });

  it("covers the same distance in two half frames, as on a 120 Hz screen", () => {
    const leftAfterHalfFrame = 1 - fractionCovered(FRACTION_PER_FRAME, 0.5);
    expect(1 - leftAfterHalfFrame ** 2).toBeCloseTo(FRACTION_PER_FRAME);
  });
});

describe("smoothStep", () => {
  it("goes from 0 to 1 between its edges", () => {
    expect(smoothStep(10, 20, 5)).toBe(0);
    expect(smoothStep(10, 20, 15)).toBe(0.5);
    expect(smoothStep(10, 20, 25)).toBe(1);
  });
});
