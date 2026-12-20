import { describe, expect, it } from "vitest";
import { createOnsetDetector, rootMeanSquare } from "./onset";

const SETTINGS = { riseRatio: 2, minimumLevel: 0.005 };
const ROOM_NOISE_LEVEL = 0.001;
const PLUCK_LEVEL = 0.2;
/** Fraction of the level a ringing string keeps from one reading to the next. */
const DECAY_PER_READING = 0.98;

describe("onset detector", () => {
  it("fires when a sound starts after silence", () => {
    const detector = createOnsetDetector(SETTINGS);
    expect(detector.isOnset(ROOM_NOISE_LEVEL)).toBe(false);
    expect(detector.isOnset(ROOM_NOISE_LEVEL)).toBe(false);
    expect(detector.isOnset(PLUCK_LEVEL)).toBe(true);
  });

  it("stays quiet while a note rings and decays", () => {
    const detector = createOnsetDetector(SETTINGS);
    detector.isOnset(PLUCK_LEVEL);
    let level = PLUCK_LEVEL;
    const READINGS_WHILE_RINGING = 50;
    for (let reading = 0; reading < READINGS_WHILE_RINGING; reading++) {
      level *= DECAY_PER_READING;
      expect(detector.isOnset(level)).toBe(false);
    }
  });

  it("fires on a new pluck while the previous note still rings", () => {
    const detector = createOnsetDetector(SETTINGS);
    const RINGING_LEVEL = 0.05;
    detector.isOnset(RINGING_LEVEL);
    expect(detector.isOnset(PLUCK_LEVEL)).toBe(true);
  });

  it("ignores noise that jumps but stays too quiet", () => {
    const detector = createOnsetDetector(SETTINGS);
    detector.isOnset(ROOM_NOISE_LEVEL);
    const LOUDER_NOISE = SETTINGS.minimumLevel / 2;
    expect(detector.isOnset(LOUDER_NOISE)).toBe(false);
  });
});

describe("rootMeanSquare", () => {
  it("measures a full-scale square wave as 1 and silence as 0", () => {
    expect(rootMeanSquare(new Float32Array([1, -1, 1, -1]))).toBe(1);
    expect(rootMeanSquare(new Float32Array(4))).toBe(0);
  });
});
