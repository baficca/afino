// Draws the charts of the drawer's visible tab. Only the visible tab is drawn,
// and nothing at all while the drawer is closed.

import type { UiText } from "../i18n/pt";
import type { PitchFrame } from "../pitch/types";
import type { AlgorithmTab } from "../tuner/settings";
import { createCmndfChart } from "./charts/cmndf-chart";
import { createPeriodChart } from "./charts/period-chart";
import { createSpectrumChart } from "./charts/spectrum-chart";

export function createAlgorithmView(drawer: HTMLElement, text: UiText) {
  const canvas = (selector: string) => drawer.querySelector<HTMLCanvasElement>(selector) as HTMLCanvasElement;
  const drawPeriodChart = createPeriodChart(canvas(".period-chart"), text);
  const drawCmndfChart = createCmndfChart(canvas(".cmndf-chart"), text);
  const drawSpectrumChart = createSpectrumChart(canvas(".spectrum-chart"), text);

  let lastFrame: PitchFrame | null = null;
  let lastTab: AlgorithmTab | null = null;

  /** `frame` is null while the tuner isn't listening. */
  return function render(frame: PitchFrame | null, tab: AlgorithmTab) {
    // The screen refreshes faster than readings arrive. Redrawing only on a
    // new reading keeps the charts' smoothing at the same pace on any screen.
    if (frame && frame === lastFrame && tab === lastTab) return;
    lastFrame = frame;
    lastTab = tab;
    if (tab === "yin") {
      drawPeriodChart(frame);
      drawCmndfChart(frame);
    } else {
      drawSpectrumChart(frame);
    }
  };
}
