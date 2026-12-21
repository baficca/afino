// The tuner page's HTML, rendered once per language at build time (spec §7).
// The runtime script fills in what changes (readout, strings, menu); this is
// the static structure and copy.

import type { PageText } from "../i18n/page-pt";
import type { UiText } from "../i18n/pt";
import { A4_STANDARD_FREQUENCY } from "../tuner/settings";

export interface TunerPageContent {
  page: PageText;
  ui: UiText;
}

export function renderTunerPage({ page, ui }: TunerPageContent): string {
  return `<!doctype html>
<html lang="${page.htmlLang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="light dark" />
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="rgb(244 241 234)" />
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="rgb(21 21 21)" />
    <title>${page.title}</title>
    <meta name="description" content="${page.description}" />
    <link rel="stylesheet" href="/src/styles/global.css" />
    <script type="module" src="/src/main.ts"></script>
  </head>
  <body>
    <main>
${renderHero(page, ui)}
${renderDrawer(page)}
      <div class="visually-hidden" aria-live="polite" aria-atomic="true" data-announcer></div>
    </main>
  </body>
</html>
`;
}

function renderHero(page: PageText, ui: UiText): string {
  return `      <section class="hero" data-state="idle" aria-label="${page.tunerLabel}">
        <canvas class="hero-wave" aria-hidden="true"></canvas>

        <header class="top">
          <span class="brand">afino</span>
          <div class="controls">
            <button class="preset-button" type="button" popovertarget="preset-menu" aria-haspopup="menu">
              <span class="preset-name">${ui.presets.guitar}</span><span class="chevron" aria-hidden="true">▾</span>
            </button>
            <div class="popover preset-menu" id="preset-menu" popover role="menu" aria-label="${page.presetMenuLabel}"></div>

            <button class="a4-button" type="button" popovertarget="a4-panel" aria-label="${ui.a4ButtonLabel(A4_STANDARD_FREQUENCY)}">
              A4 · <span class="a4-value">${A4_STANDARD_FREQUENCY}</span> Hz
            </button>
            <div class="popover a4-panel" id="a4-panel" popover role="dialog" aria-label="${page.a4PanelLabel}">
              <div class="label">${page.a4PanelTitle}</div>
              <div class="stepper">
                <button type="button" data-step="-1" aria-label="${page.decreaseA4}">−</button>
                <output aria-live="polite"><span class="a4-value">${A4_STANDARD_FREQUENCY}</span> Hz</output>
                <button type="button" data-step="1" aria-label="${page.increaseA4}">+</button>
              </div>
              <div class="shortcuts">
                <button type="button" data-a4="440">440</button>
                <button type="button" data-a4="442">442</button>
                <button type="button" data-a4="432">432</button>
              </div>
            </div>
          </div>
        </header>

        <div class="center">
          <div class="ring">
            <svg viewBox="0 0 300 300" aria-hidden="true">
              <circle class="halo" cx="150" cy="150" r="142" />
              <circle class="track" cx="150" cy="150" r="128" />
              <circle class="closed" cx="150" cy="150" r="128" pathLength="100" />
              <path class="deviation" d="" />
              <line class="target" x1="150" y1="13" x2="150" y2="31" />
            </svg>

            <div class="readout">
              <div class="note empty"><span class="note-letter">—</span><sub class="note-octave"></sub></div>
              <div class="solfege"></div>
              <div class="meta"><span class="hz"></span><span class="cents"></span></div>
            </div>

            <div class="overlay overlay-idle">
              <button class="start-button" type="button">${ui.start}</button>
            </div>
            <div class="overlay overlay-denied">
              <strong>${ui.noMic}</strong>
              <button class="start-button ghost" type="button">${ui.retry}</button>
            </div>
          </div>

          <ol class="strings" aria-label="${page.stringsLabel}"></ol>
          <p class="hint"></p>
        </div>

        <div class="algorithm-launcher">
          <button class="algorithm-button" type="button" aria-controls="algorithm-drawer" aria-expanded="false">
            <canvas class="teaser" aria-hidden="true"></canvas>
            ${page.seeAlgorithm}
          </button>
        </div>
      </section>`;
}

function renderDrawer(page: PageText): string {
  const chart = (title: string, tipId: string, canvasClass: string) => `          <figure>
            <figcaption>
              <span class="label">${title}</span>
              <button class="chart-info" type="button" popovertarget="${tipId}" aria-label="${page.chartInfoLabel}">?</button>
            </figcaption>
            <canvas class="${canvasClass}" aria-hidden="true"></canvas>
          </figure>`;
  const tip = (tipId: string, tipHtml: string) => `          <div class="popover chart-tip" id="${tipId}" popover>
            ${tipHtml}
          </div>`;

  return `      <aside class="algorithm-drawer" id="algorithm-drawer" aria-label="${page.drawerLabel}" inert>
        <div class="drawer-head">
          <div class="drawer-tabs" role="tablist" aria-label="${page.drawerTabsLabel}">
            <button type="button" role="tab" id="tab-yin" aria-controls="panel-yin" data-tab="yin">${page.yinTab}</button>
            <button type="button" role="tab" id="tab-fft" aria-controls="panel-fft" data-tab="fft">${page.fftTab}</button>
          </div>
          <button class="drawer-close" type="button" aria-label="${page.close}">✕</button>
        </div>
        <div class="drawer-panel" role="tabpanel" id="panel-yin" aria-labelledby="tab-yin" data-tab="yin">
${chart(page.periodChartTitle, "tip-period", "period-chart")}
${tip("tip-period", page.periodChartTip)}
${chart(page.cmndfChartTitle, "tip-cmndf", "cmndf-chart tall")}
${tip("tip-cmndf", page.cmndfChartTip)}
        </div>
        <div class="drawer-panel" role="tabpanel" id="panel-fft" aria-labelledby="tab-fft" data-tab="fft" hidden>
${chart(page.spectrumChartTitle, "tip-spectrum", "spectrum-chart tall")}
${tip("tip-spectrum", page.spectrumChartTip)}
        </div>
      </aside>`;
}
