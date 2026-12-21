import { beforeAll, describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { pt } from "../i18n/pt";
import type { Palette } from "../ui/colors";
import { FIGURE_IDS } from "./figures";
import type { Illustration, Scene } from "./illustration";

/** A canvas as wide as a phone's text column, and one as wide as the desktop column. */
const PHONE_WIDTH = 327;
const DESKTOP_WIDTH = 640;
const ILLUSTRATION_HEIGHT = 220;
/** Moments checked in each animation, as fractions of its duration. */
const MOMENTS = [0, 0.25, 0.5, 0.75, 1];
const TEST_COLOR = "rgb(1, 2, 3)";
const TEST_PALETTE: Palette = {
  foreground: TEST_COLOR,
  muted: TEST_COLOR,
  primary: TEST_COLOR,
  primaryTint: TEST_COLOR,
  border: TEST_COLOR,
};
/** Rough width of one character of the 11px label font, for measureText. */
const CHARACTER_WIDTH = 6.6;

/** A 2D context that only records the numbers passed to its drawing methods. */
function recordingContext() {
  const numbers: number[] = [];
  const texts: string[] = [];
  const context = new Proxy({} as Record<string | symbol, unknown>, {
    get(target, property) {
      if (property in target) return target[property];
      if (property === "measureText") return (text: string) => ({ width: text.length * CHARACTER_WIDTH });
      return (...args: unknown[]) => {
        for (const argument of args) {
          if (typeof argument === "number") numbers.push(argument);
          if (typeof argument === "string") texts.push(argument);
        }
      };
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    },
  });
  return { context: context as unknown as CanvasRenderingContext2D, numbers, texts };
}

let illustrations: Record<string, Illustration>;

beforeAll(async () => {
  // colors.ts listens for theme changes when it loads, which needs matchMedia.
  globalThis.matchMedia = (() => ({ addEventListener() {} })) as unknown as typeof matchMedia;
  ({ ILLUSTRATIONS: illustrations } = await import("./illustrations"));
});

describe.each([
  ["pt", pt],
  ["en", en],
])("illustrations in %s", (_language, text) => {
  it.each(FIGURE_IDS.flatMap((figureId) => [PHONE_WIDTH, DESKTOP_WIDTH].map((width) => [figureId, width] as const)))(
    "%s draws finite coordinates at %ipx wide",
    (figureId, width) => {
      const illustration = illustrations[figureId] as Illustration;
      for (const moment of MOMENTS) {
        const { context, numbers } = recordingContext();
        const scene: Scene = {
          context,
          width,
          height: ILLUSTRATION_HEIGHT,
          colors: TEST_PALETTE,
          text: text.illustrations,
          chartText: text.charts,
          formatDecimal: (value, fractionDigits) => value.toFixed(fractionDigits),
        };
        illustration.draw(scene, moment * illustration.duration);
        expect(numbers.length).toBeGreaterThan(0);
        expect(numbers.every(Number.isFinite)).toBe(true);
      }
    },
  );
});

describe("dips illustration", () => {
  it("marks the first dip below the threshold and the second one, as YIN sees them", () => {
    const { context, texts } = recordingContext();
    const illustration = illustrations.dips as Illustration;
    illustration.draw(
      {
        context,
        width: DESKTOP_WIDTH,
        height: ILLUSTRATION_HEIGHT,
        colors: TEST_PALETTE,
        text: en.illustrations,
        chartText: en.charts,
        formatDecimal: (value, fractionDigits) => value.toFixed(fractionDigits),
      },
      illustration.duration,
    );
    expect(texts).toContain(en.illustrations.firstDip);
    expect(texts).toContain(en.illustrations.secondDip);
  });
});

describe("parabola illustration", () => {
  it("marks the true bottom on its final frame", () => {
    const { context, texts } = recordingContext();
    const illustration = illustrations.parabola as Illustration;
    illustration.draw(
      {
        context,
        width: DESKTOP_WIDTH,
        height: ILLUSTRATION_HEIGHT,
        colors: TEST_PALETTE,
        text: en.illustrations,
        chartText: en.charts,
        formatDecimal: (value, fractionDigits) => value.toFixed(fractionDigits),
      },
      illustration.duration,
    );
    expect(texts).toContain(en.illustrations.trueBottom);
  });
});
