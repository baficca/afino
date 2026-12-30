import { describe, expect, it } from "vitest";
import { PRESETS } from "../tuner/presets";
import { FIGURES, figureForNote, plateValue, plateWaves, stepToStillLine } from "./chladni-figure";

describe("figureForNote", () => {
  it.each(PRESETS.filter((preset) => preset.strings))("gives each string of $id its own figure", ({ strings }) => {
    const figures = (strings ?? []).map(figureForNote);
    expect(new Set(figures).size).toBe(figures.length);
  });

  it("keeps m far enough from n for the figure to hold together", () => {
    const MIN_DIFFERENCE = 2;
    for (const { n, m } of FIGURES) expect(m - n).toBeGreaterThanOrEqual(MIN_DIFFERENCE);
  });

  it("has no repeated figures", () => {
    expect(new Set(FIGURES.map(({ n, m }) => `${n},${m}`)).size).toBe(FIGURES.length);
  });
});

describe("plateWaves", () => {
  const figure = { n: 3, m: 5 };

  it("doesn't distort or tremble in tune", () => {
    const inTune = plateWaves(figure, 0, 0);
    expect(inTune.mFrequency).toBeCloseTo((figure.m * Math.PI) / 2);
    expect(plateWaves(figure, 0, 0.1)).toEqual(inTune);
  });

  it("lowers m when flat and raises it when sharp", () => {
    const inTune = plateWaves(figure, 0, 0).mFrequency;
    expect(plateWaves(figure, -20, 0).mFrequency).toBeLessThan(inTune);
    expect(plateWaves(figure, 20, 0).mFrequency).toBeGreaterThan(inTune);
  });
});

describe("stepToStillLine", () => {
  it.each(FIGURES)("brings grains to the still lines of [$n, $m]", (figure) => {
    const FRAMES = 200;
    const PULL_PER_FRAME = 0.16;
    const GRID_STEP = 0.17;
    const ON_A_LINE = 0.02;
    const waves = plateWaves(figure, 0, 0);
    const step = { u: 0, v: 0 };
    let grainCount = 0;
    let grainsOnLines = 0;
    // Starts off the diagonals, which are still lines of every figure.
    for (let startU = -0.95; startU < 1; startU += GRID_STEP) {
      for (let startV = -0.9; startV < 1; startV += GRID_STEP) {
        let u = startU;
        let v = startV;
        for (let frame = 0; frame < FRAMES; frame++) {
          stepToStillLine(waves, u, v, step);
          u += step.u * PULL_PER_FRAME;
          v += step.v * PULL_PER_FRAME;
        }
        grainCount++;
        if (Math.abs(plateValue(waves, u, v)) < ON_A_LINE) grainsOnLines++;
      }
    }
    expect(grainsOnLines / grainCount).toBeGreaterThan(0.95);
  });
});
