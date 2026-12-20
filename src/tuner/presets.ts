import { parseNoteName } from "../dsp/notes";

export type PresetId = "guitar" | "cavaquinho" | "ukulele" | "bass4" | "bass5" | "chromatic";

export interface Preset {
  id: PresetId;
  /** MIDI numbers of the strings in playing order, or null for chromatic mode. */
  strings: readonly number[] | null;
}

function definePreset(id: PresetId, stringNames: string[] | null): Preset {
  return { id, strings: stringNames ? stringNames.map(parseNoteName) : null };
}

export const PRESETS: readonly Preset[] = [
  definePreset("guitar", ["E2", "A2", "D3", "G3", "B3", "E4"]),
  definePreset("cavaquinho", ["D4", "G4", "B4", "D5"]),
  definePreset("ukulele", ["G4", "C4", "E4", "A4"]),
  definePreset("bass4", ["E1", "A1", "D2", "G2"]),
  definePreset("bass5", ["B0", "E1", "A1", "D2", "G2"]),
  definePreset("chromatic", null),
];

export const DEFAULT_PRESET: PresetId = "guitar";

export function presetById(id: PresetId): Preset {
  return PRESETS.find((preset) => preset.id === id) ?? (PRESETS[0] as Preset);
}

export function isPresetId(value: unknown): value is PresetId {
  return PRESETS.some((preset) => preset.id === value);
}
