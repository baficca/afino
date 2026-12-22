import { describe, expect, it } from "vitest";
import { createTuningTime, type TuningTimeStore } from "./tuning-time";

/** A store in memory that remembers what was last saved. */
function memoryStore(initialMilliseconds = 0): TuningTimeStore & { saved: number | null } {
  return {
    saved: null,
    load: () => initialMilliseconds,
    save(totalMilliseconds) {
      this.saved = totalMilliseconds;
    },
  };
}

const SESSION_START = 1_000;
const TEN_SECONDS = 10_000;
const FIVE_SECONDS = 5_000;

describe("createTuningTime", () => {
  it("starts from the total saved on earlier visits", () => {
    const tuningTime = createTuningTime(memoryStore(TEN_SECONDS));
    expect(tuningTime.totalMilliseconds(SESSION_START)).toBe(TEN_SECONDS);
  });

  it("counts the current session while the tuner listens", () => {
    const tuningTime = createTuningTime(memoryStore());
    tuningTime.start(SESSION_START);
    expect(tuningTime.totalMilliseconds(SESSION_START + FIVE_SECONDS)).toBe(FIVE_SECONDS);
  });

  it("adds each session to the total and saves it when the tuner stops", () => {
    const store = memoryStore();
    const tuningTime = createTuningTime(store);
    tuningTime.start(SESSION_START);
    tuningTime.stop(SESSION_START + TEN_SECONDS);
    const secondSessionStart = SESSION_START + 2 * TEN_SECONDS;
    tuningTime.start(secondSessionStart);
    tuningTime.stop(secondSessionStart + FIVE_SECONDS);
    expect(store.saved).toBe(TEN_SECONDS + FIVE_SECONDS);
    expect(tuningTime.totalMilliseconds(secondSessionStart + TEN_SECONDS)).toBe(TEN_SECONDS + FIVE_SECONDS);
  });

  it("keeps the first start when start is called again while listening", () => {
    const tuningTime = createTuningTime(memoryStore());
    tuningTime.start(SESSION_START);
    tuningTime.start(SESSION_START + FIVE_SECONDS);
    expect(tuningTime.totalMilliseconds(SESSION_START + TEN_SECONDS)).toBe(TEN_SECONDS);
  });

  it("ignores a stop while the tuner isn't listening", () => {
    const store = memoryStore(TEN_SECONDS);
    const tuningTime = createTuningTime(store);
    tuningTime.stop(SESSION_START);
    expect(store.saved).toBeNull();
    expect(tuningTime.totalMilliseconds(SESSION_START)).toBe(TEN_SECONDS);
  });
});
