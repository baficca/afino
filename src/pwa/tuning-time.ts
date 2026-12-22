// How long the tuner has been listening, added up across sessions. The
// "Add to Home Screen" hint waits for about a minute of it (spec §8), so it
// only shows to someone who actually uses the tuner.

/** Where the running total, in milliseconds, is kept between visits. */
export interface TuningTimeStore {
  load(): number;
  save(totalMilliseconds: number): void;
}

export interface TuningTime {
  /** The tuner started listening. A second call while listening changes nothing. */
  start(now: number): void;
  /** The tuner stopped: the session is added to the total, which is saved. */
  stop(now: number): void;
  /** The total so far, the current session included. */
  totalMilliseconds(now: number): number;
}

export function createTuningTime(store: TuningTimeStore): TuningTime {
  let savedMilliseconds = store.load();
  /** When the current session started, or null while the tuner isn't listening. */
  let sessionStart: number | null = null;

  const sessionMilliseconds = (now: number) => (sessionStart === null ? 0 : now - sessionStart);

  return {
    start(now) {
      if (sessionStart === null) sessionStart = now;
    },

    stop(now) {
      if (sessionStart === null) return;
      savedMilliseconds += sessionMilliseconds(now);
      sessionStart = null;
      store.save(savedMilliseconds);
    },

    totalMilliseconds(now) {
      return savedMilliseconds + sessionMilliseconds(now);
    },
  };
}

const TUNING_TIME_STORAGE_KEY = "afino:tuning-time";

/** The total in localStorage. Without storage, it starts at zero on every visit. */
export const localTuningTimeStore: TuningTimeStore = {
  load() {
    try {
      const saved = Number(localStorage.getItem(TUNING_TIME_STORAGE_KEY));
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  },
  save(totalMilliseconds) {
    try {
      localStorage.setItem(TUNING_TIME_STORAGE_KEY, String(Math.round(totalMilliseconds)));
    } catch {}
  },
};
