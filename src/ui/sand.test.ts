import { describe, expect, it } from "vitest";
import { type Figure, figureForNote } from "./chladni-figure";
import { createSand, grainSpacing, type Sand } from "./sand";

const WIDTH = 900;
const HEIGHT = 700;
const ring = { centerX: WIDTH / 2, centerY: HEIGHT / 2, unit: 1 };
const FRAMES_PER_SECOND = 60;

function play(sand: Sand, figure: Figure | null, seconds: number) {
  for (let frame = 0; frame < seconds * FRAMES_PER_SECOND; frame++) {
    sand.move({ figure, cents: 0, loudness: 0.7 }, ring, frame / FRAMES_PER_SECOND, 1);
  }
}

/** Fraction of small squares of the hero that hold at least one grain: it drops as the sand bunches up. */
function coveredFraction(sand: Sand): number {
  const SQUARE_SIZE = 12;
  const { x, y } = sand.positions();
  const columns = Math.ceil(WIDTH / SQUARE_SIZE);
  const rows = Math.ceil(HEIGHT / SQUARE_SIZE);
  const covered = new Set<number>();
  x.forEach((grainX, grain) => {
    const grainY = y[grain] as number;
    covered.add(Math.floor(grainY / SQUARE_SIZE) * columns + Math.floor(grainX / SQUARE_SIZE));
  });
  return covered.size / (columns * rows);
}

describe("createSand", () => {
  it("returns to the grid and rests after a note", () => {
    const sand = createSand();
    sand.layOut(WIDTH, HEIGHT);
    const gridX = sand.positions().x.slice();
    expect(sand.isAtRest()).toBe(true);
    play(sand, figureForNote(50), 1);
    expect(sand.isAtRest()).toBe(false);
    expect(sand.positions().x).not.toEqual(gridX);
    play(sand, null, 5);
    expect(sand.isAtRest()).toBe(true);
    expect(sand.positions().x).toEqual(gridX);
  });

  it("draws a figure as well after other notes as from the grid", () => {
    const GUITAR_STRINGS = [40, 45, 50, 55, 59, 64];
    const SECONDS_PER_NOTE = 2;
    const LEAST_KEPT = 0.9;
    const manyNotes = createSand();
    manyNotes.layOut(WIDTH, HEIGHT);
    for (const midiNumber of [...GUITAR_STRINGS, ...GUITAR_STRINGS]) {
      const oneNote = createSand();
      oneNote.layOut(WIDTH, HEIGHT);
      play(oneNote, figureForNote(midiNumber), SECONDS_PER_NOTE);
      play(manyNotes, figureForNote(midiNumber), SECONDS_PER_NOTE);
      expect(coveredFraction(manyNotes) / coveredFraction(oneNote)).toBeGreaterThan(LEAST_KEPT);
    }
  });
});

describe("grainSpacing", () => {
  it("is 10 px up to a laptop's size, and widens on a 4K screen", () => {
    expect(grainSpacing(1280, 860)).toBe(10);
    const spacing = grainSpacing(3840, 2160);
    expect((3840 / spacing) * (2160 / spacing)).toBeLessThanOrEqual(14_001);
  });
});
