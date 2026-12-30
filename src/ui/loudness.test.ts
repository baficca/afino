import { describe, expect, it } from "vitest";
import { DISPLAY } from "../tuner/display";
import { loudnessBetween, loudnessOfLevel } from "./loudness";

describe("loudnessBetween", () => {
  const QUIET_LEVEL = 0.001;
  const LOUD_LEVEL = 0.1;

  it("goes from 0 to 1 and stays there outside the range", () => {
    expect(loudnessBetween(0, QUIET_LEVEL, LOUD_LEVEL)).toBe(0);
    expect(loudnessBetween(QUIET_LEVEL, QUIET_LEVEL, LOUD_LEVEL)).toBe(0);
    expect(loudnessBetween(LOUD_LEVEL, QUIET_LEVEL, LOUD_LEVEL)).toBeCloseTo(1);
    expect(loudnessBetween(1, QUIET_LEVEL, LOUD_LEVEL)).toBe(1);
  });

  it("is measured in decibels, so ten times quieter is halfway down two decades", () => {
    const TEN_TIMES_QUIETER_THAN_LOUD = 0.01;
    expect(loudnessBetween(TEN_TIMES_QUIETER_THAN_LOUD, QUIET_LEVEL, LOUD_LEVEL)).toBeCloseTo(0.5);
  });
});

describe("loudnessOfLevel", () => {
  it("is 0 at the volume gate", () => {
    expect(loudnessOfLevel(DISPLAY.volumeGate)).toBe(0);
  });
});
