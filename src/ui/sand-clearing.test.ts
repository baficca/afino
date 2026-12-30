import { describe, expect, it } from "vitest";
import type { HeroLayout } from "./hero-layout";
import { createVisibilityMap, sandVisibility } from "./sand-clearing";

const layout: HeroLayout = {
  width: 1200,
  height: 800,
  ring: { centerX: 600, centerY: 350, unit: 1 },
  pieces: [{ left: 20, top: 20, width: 100, height: 30 }],
};

describe("sandVisibility", () => {
  it("clears the ring, the pieces, and the bottom", () => {
    const { ring, height } = layout;
    expect(sandVisibility(layout, ring.centerX, ring.centerY)).toBe(0);
    expect(sandVisibility(layout, 70, 35)).toBe(0);
    expect(sandVisibility(layout, 125, 35)).toBe(0);
    expect(sandVisibility(layout, 150, height)).toBe(0);
  });

  it("shows the sand fully away from everything", () => {
    expect(sandVisibility(layout, 1100, 300)).toBe(1);
  });
});

describe("createVisibilityMap", () => {
  it("stays close to the exact visibility, and is 0 outside the hero", () => {
    const LARGEST_STEP = 0.15;
    const visibilityAt = createVisibilityMap(layout);
    for (let x = 0; x < layout.width; x += 37) {
      for (let y = 0; y < layout.height; y += 41) {
        expect(Math.abs(visibilityAt(x, y) - sandVisibility(layout, x, y))).toBeLessThan(LARGEST_STEP);
      }
    }
    expect(visibilityAt(-1, 300)).toBe(0);
    expect(visibilityAt(layout.width + 1, 300)).toBe(0);
  });
});
