import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSettings, saveSettings } from "./settings";

describe("the sand's setting", () => {
  beforeEach(() => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    });
    return () => vi.unstubAllGlobals();
  });

  it("is on for settings saved before it existed", () => {
    expect(loadSettings().isSandOn).toBe(true);
  });

  it("keeps the last choice", () => {
    saveSettings({ ...loadSettings(), isSandOn: false });
    expect(loadSettings().isSandOn).toBe(false);
    saveSettings({ ...loadSettings(), isSandOn: true });
    expect(loadSettings().isSandOn).toBe(true);
  });
});
