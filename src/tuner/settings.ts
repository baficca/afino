import { DEFAULT_PRESET, isPresetId, type PresetId } from "./presets";

/** Range for calibrating A4, in Hz (spec §1). */
export const A4_MIN_FREQUENCY = 415;
export const A4_MAX_FREQUENCY = 466;
export const A4_STANDARD_FREQUENCY = 440;

/** Tabs of the "See the algorithm" drawer. */
export const ALGORITHM_TABS = ["yin", "fft"] as const;
export type AlgorithmTab = (typeof ALGORITHM_TABS)[number];
const DEFAULT_ALGORITHM_TAB: AlgorithmTab = "yin";

const STORAGE_KEYS = { preset: "afino:preset", a4Frequency: "afino:a4", algorithmTab: "afino:algorithm-tab" } as const;

export interface Settings {
  preset: PresetId;
  a4Frequency: number;
  /** The drawer always starts closed; only the last tab is remembered. */
  algorithmTab: AlgorithmTab;
}

export function isAlgorithmTab(value: unknown): value is AlgorithmTab {
  return ALGORITHM_TABS.some((tab) => tab === value);
}

export function clampA4Frequency(frequency: number): number {
  return Math.min(A4_MAX_FREQUENCY, Math.max(A4_MIN_FREQUENCY, Math.round(frequency)));
}

export function loadSettings(): Settings {
  const savedPreset = readStorage(STORAGE_KEYS.preset);
  const savedA4 = Number(readStorage(STORAGE_KEYS.a4Frequency));
  const isValidA4 = Number.isFinite(savedA4) && savedA4 >= A4_MIN_FREQUENCY && savedA4 <= A4_MAX_FREQUENCY;
  const savedAlgorithmTab = readStorage(STORAGE_KEYS.algorithmTab);
  return {
    preset: isPresetId(savedPreset) ? savedPreset : DEFAULT_PRESET,
    a4Frequency: isValidA4 ? Math.round(savedA4) : A4_STANDARD_FREQUENCY,
    algorithmTab: isAlgorithmTab(savedAlgorithmTab) ? savedAlgorithmTab : DEFAULT_ALGORITHM_TAB,
  };
}

export function saveSettings(settings: Settings): void {
  writeStorage(STORAGE_KEYS.preset, settings.preset);
  writeStorage(STORAGE_KEYS.a4Frequency, String(settings.a4Frequency));
  writeStorage(STORAGE_KEYS.algorithmTab, settings.algorithmTab);
}

// localStorage can throw (private mode, disabled storage); settings just won't persist.
function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {}
}
