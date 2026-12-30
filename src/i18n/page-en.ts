// Static page copy for /en/, matching page-pt.ts key for key.
import { HTML_LANG_BY_LANGUAGE } from "./language";
import type { PageText } from "./page-pt";

export const pageEn: PageText = {
  language: "en",
  htmlLang: HTML_LANG_BY_LANGUAGE.en,
  title: "Afino · Online tuner, no ads",
  description: "An ad-free online tuner for any instrument. Shows, live, how it finds the note.",
  tunerLabel: "Tuner",
  presetMenuLabel: "Instrument",
  a4PanelLabel: "A4 calibration",
  a4PanelTitle: "Calibration · A4",
  decreaseA4: "Lower by 1 Hz",
  increaseA4: "Raise by 1 Hz",
  howItWorksLink: "How it works",
  explanationLabel: "How it works",
  explanationAnchor: "how-it-works",
  languageMenuLabel: "Language",
  stringsLabel: "Strings",
  seeAlgorithm: "See the algorithm",
  sandButtonLabel: "Sand in the background",
  drawerLabel: "The algorithm",
  drawerTabsLabel: "Algorithm",
  yinTab: "YIN",
  fftTab: "Compare with FFT",
  close: "Close",
  chartInfoLabel: "About this chart",
  repositoryLink: "Source on GitHub",
  madeBy: "Made by",
  periodChartTitle: "Wave",
  periodChartTip:
    "<p><strong>The detected period.</strong> The highlighted stretch is one period: the part of the wave that repeats. The shorter the period, the higher the note.</p>",
  cmndfChartTitle: "Where the wave repeats",
  cmndfChartTip:
    '<p><strong>CMNDF.</strong> YIN compares the wave with a copy of itself, shifted a little at a time, and measures how much the two differ. Near 1, they don\'t look alike; near 0, the copy lines up.</p><p>The wave repeats every cycle, so the curve has several dips. The first one below the threshold is one cycle: the period of the note.</p><p class="term">CMNDF: cumulative mean normalized difference function.</p>',
  spectrumChartTitle: "Spectrum",
  spectrumChartTip:
    "<p><strong>The tallest peak isn't always the note.</strong> The spectrum shows how strong each frequency is in the sound. The string plays the note and its harmonics together, and the tallest peak is sometimes a harmonic, an octave up. YIN doesn't fall for it.</p>",
};
