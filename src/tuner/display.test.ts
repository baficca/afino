import { describe, expect, it } from "vitest";
import { CENTS_PER_OCTAVE, frequencyOfMidiNumber, parseNoteName } from "../dsp/notes";
import type { PitchFrame } from "../pitch/types";
import { createDisplayModel, DISPLAY } from "./display";
import { type PresetId, presetById } from "./presets";

const A2_FREQUENCY = frequencyOfMidiNumber(parseNoteName("A2"), 440);
const D3_FREQUENCY = frequencyOfMidiNumber(parseNoteName("D3"), 440);
const A_STRING_INDEX = 1;
/** Readings arrive about every 20 ms (spec §11). */
const MS_BETWEEN_READINGS = 20;

const detune = (frequency: number, cents: number) => frequency * 2 ** (cents / CENTS_PER_OCTAVE);

function makeFrame(time: number, frequency: number | null, overrides: Partial<PitchFrame> = {}): PitchFrame {
  return {
    frequency,
    level: 0.2,
    confidence: 0.9,
    sinceOnset: 1,
    samples: new Float32Array(0),
    sampleRate: 48000,
    time,
    ...overrides,
  };
}

function createModel(presetId: PresetId = "guitar") {
  return createDisplayModel(() => ({ preset: presetById(presetId), a4Frequency: 440 }));
}

/** Feeds the same frequency from `startTime` to `endTime` and returns the last state. */
function feed(model: ReturnType<typeof createModel>, frequency: number, startTime: number, endTime: number) {
  let state = model.update(makeFrame(startTime, frequency));
  for (let time = startTime + MS_BETWEEN_READINGS; time <= endTime; time += MS_BETWEEN_READINGS) {
    state = model.update(makeFrame(time, frequency));
  }
  return state;
}

describe("display model", () => {
  it("shows the target string and its deviation", () => {
    const state = createModel().update(makeFrame(0, detune(A2_FREQUENCY, 12)));
    expect(state.status).toBe("reading");
    expect(state.note?.letter).toBe("A");
    expect(state.stringIndex).toBe(A_STRING_INDEX);
    expect(state.cents).toBeCloseTo(12, 6);
  });

  it("ignores readings below the volume gate", () => {
    const state = createModel().update(makeFrame(0, A2_FREQUENCY, { level: DISPLAY.volumeGate / 2 }));
    expect(state.status).toBe("listening");
    expect(state.note).toBeNull();
    expect(state.isAudible).toBe(false);
  });

  it("skips the attack", () => {
    const duringAttack = DISPLAY.attackToSkip / 2;
    const state = createModel().update(makeFrame(0, A2_FREQUENCY, { sinceOnset: duringAttack }));
    expect(state.note).toBeNull();
  });

  it("smooths out a single outlier with the median", () => {
    const model = createModel();
    feed(model, detune(A2_FREQUENCY, 10), 0, 80);
    const state = model.update(makeFrame(100, detune(A2_FREQUENCY, 45)));
    expect(state.cents).toBeCloseTo(10, 1);
  });

  it("settles after staying in the zone and marks the string as tuned", () => {
    const model = createModel();
    const firstReading = model.update(makeFrame(0, detune(A2_FREQUENCY, 1)));
    expect(firstReading.settled).toBe(false);
    const state = feed(model, detune(A2_FREQUENCY, 1), MS_BETWEEN_READINGS, DISPLAY.settleAfter);
    expect(state.settled).toBe(true);
    expect(state.tunedStrings.has(A_STRING_INDEX)).toBe(true);
  });

  it("does not settle outside the zone", () => {
    const state = feed(createModel(), detune(A2_FREQUENCY, 8), 0, 1000);
    expect(state.settled).toBe(false);
  });

  it("holds and fades the last note, then returns to listening", () => {
    const model = createModel();
    model.update(makeFrame(0, A2_FREQUENCY));
    const halfway = model.update(makeFrame(DISPLAY.holdDuration / 2, null));
    expect(halfway.status).toBe("holding");
    expect(halfway.note?.letter).toBe("A");
    expect(halfway.opacity).toBeCloseTo(0.5, 2);
    const afterHold = model.update(makeFrame(DISPLAY.holdDuration + 1, null));
    expect(afterHold.status).toBe("listening");
    expect(afterHold.note).toBeNull();
  });

  it("lets a new note take over immediately", () => {
    const model = createModel("chromatic");
    model.update(makeFrame(0, detune(A2_FREQUENCY, 20)));
    const state = model.update(makeFrame(MS_BETWEEN_READINGS, D3_FREQUENCY));
    expect(state.note?.letter).toBe("D");
    expect(state.cents).toBeCloseTo(0, 6);
  });

  it("forgets tuned strings on reset", () => {
    const model = createModel();
    feed(model, A2_FREQUENCY, 0, 400);
    model.reset();
    expect(model.update(makeFrame(420, null)).tunedStrings.size).toBe(0);
  });
});
