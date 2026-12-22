// Keeps the screen on while the tuner listens (spec §4): a guitarist's hands
// are on the strings, not on the phone. Released when the audio stops; the
// browser also releases it when the tab is hidden, which stops the tuner too.

export interface ScreenWakeLock {
  /** Asks the browser to keep the screen on. Without support or permission, nothing happens. */
  hold(): void;
  release(): void;
}

export function createScreenWakeLock(): ScreenWakeLock {
  let sentinel: WakeLockSentinel | null = null;
  /** Whether the lock is wanted now, so a request that resolves after release() is let go at once. */
  let isWanted = false;

  return {
    hold() {
      isWanted = true;
      if (sentinel || !("wakeLock" in navigator)) return;
      navigator.wakeLock
        .request("screen")
        .then((acquired) => {
          if (!isWanted) return acquired.release();
          sentinel = acquired;
          // Released by the browser (the tab was hidden): a later hold() asks again.
          acquired.addEventListener("release", () => {
            if (sentinel === acquired) sentinel = null;
          });
        })
        // Refused (low battery, a policy, a hidden tab): the tuner works without it.
        .catch(() => {});
    },

    release() {
      isWanted = false;
      sentinel?.release();
      sentinel = null;
    },
  };
}
