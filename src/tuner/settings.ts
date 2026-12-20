import { DEFAULT_PRESET, isPresetId, type PresetId } from "./presets";

/** Range for calibrating A4, in Hz (spec §1). */
export const A4_MIN_FREQUENCY = 415;
export const A4_MAX_FREQUENCY = 466;
export const A4_STANDARD_FREQUENCY = 440;

const STORAGE_KEYS = { preset: "afino:preset", a4Frequency: "afino:a4" } as const;

export interface Settings {
  preset: PresetId;
  a4Frequency: number;
}

export function clampA4Frequency(frequency: number): number {
  return Math.min(A4_MAX_FREQUENCY, Math.max(A4_MIN_FREQUENCY, Math.round(frequency)));
}

export function loadSettings(): Settings {
  const savedPreset = readStorage(STORAGE_KEYS.preset);
  const savedA4 = Number(readStorage(STORAGE_KEYS.a4Frequency));
  const isValidA4 = Number.isFinite(savedA4) && savedA4 >= A4_MIN_FREQUENCY && savedA4 <= A4_MAX_FREQUENCY;
  return {
    preset: isPresetId(savedPreset) ? savedPreset : DEFAULT_PRESET,
    a4Frequency: isValidA4 ? Math.round(savedA4) : A4_STANDARD_FREQUENCY,
  };
}

export function saveSettings(settings: Settings): void {
  writeStorage(STORAGE_KEYS.preset, settings.preset);
  writeStorage(STORAGE_KEYS.a4Frequency, String(settings.a4Frequency));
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
