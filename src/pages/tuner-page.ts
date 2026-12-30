// The tuner page's HTML, rendered once per language at build time.
// The runtime script fills in what changes (readout, strings, menu); this is
// the static structure and copy.

import { HTML_LANG_BY_LANGUAGE, LANGUAGE_NAMES, LANGUAGES } from "../i18n/language";
import type { PageText } from "../i18n/page-pt";
import type { UiText } from "../i18n/pt";
import { A4_STANDARD_FREQUENCY } from "../tuner/settings";
import { STRING_PLACEHOLDER_HTML } from "../ui/string-list";
import { type Explanation, type ExplanationBlock, termTipId } from "./explanation-content";

export interface TunerPageContent {
  page: PageText;
  ui: UiText;
  explanation: Explanation;
}

/** Where the top row (repository only) and the footer link to. */
const REPOSITORY_URL = "https://github.com/baficca/afino";
const PORTFOLIO_URL = "https://thebarba.dev";

/** GitHub's mark, on a 16 × 16 grid (Octicons, "mark-github"). */
const GITHUB_MARK_PATH =
  "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z";

/** The usual sign for translation, 文 next to A, on a 24 × 24 grid (Material Icons, "translate"). */
const TRANSLATE_ICON_PATH =
  "M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z";

/** The arrow of the buttons that open a menu or a panel. */
const SELECT_CHEVRON_HTML = `<svg class="chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" /></svg>`;

/** Grains of sand in a 3 × 3 grid, crossed out while the sand is off (tuner.css). */
const SAND_ICON_HTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="sand-grains" d="M5 5h0M12 5h0M19 5h0M5 12h0M12 12h0M19 12h0M5 19h0M12 19h0M19 19h0" /><path class="sand-off-mark" d="M3 21 21 3" /></svg>`;

/** Blocks are numbered 01, 02… */
const BLOCK_NUMBER_DIGITS = 2;

export function renderTunerPage({ page, ui, explanation }: TunerPageContent): string {
  return `<!doctype html>
<html lang="${page.htmlLang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="light dark" />
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="rgb(244 241 234)" />
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="rgb(21 21 21)" />
    <!-- Installed from the iOS share sheet: full screen, with its own name under the icon. -->
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="Afino" />
    <title>${page.title}</title>
    <meta name="description" content="${page.description}" />
    <script>
      // Picks the hero's entrance (src/ui/entrance.ts) before the first frame,
      // so it's inline. Until the entrance plays, a class hides its pieces
      // (tuner.css): "entering" on a direct load, "entering-from-cover" when
      // arriving from the language cover in a view transition, which leaves
      // the ring and the logo visible for the transition to carry them in.
      // The script module may run after the reveal, so the entrance's kind
      // and the reveal time are handed over in a promise.
      const SHOW_WITHOUT_SCRIPT_AFTER_MS = 3000; // if the module never runs, the pieces show anyway
      const root = document.documentElement;
      root.classList.add("entering");
      window.heroEntrance = new Promise((resolve) => {
        if (!("onpagereveal" in window)) return resolve({ kind: "direct", revealTime: performance.now() });
        addEventListener(
          "pagereveal",
          (event) => {
            const referrer = document.referrer ? new URL(document.referrer) : null;
            const cameFromCover = referrer?.origin === location.origin && referrer.pathname === "/";
            const kind = event.viewTransition && cameFromCover ? "cover" : "direct";
            if (kind === "cover") root.classList.replace("entering", "entering-from-cover");
            resolve({ kind, revealTime: performance.now() });
          },
          { once: true },
        );
      });
      setTimeout(() => root.classList.remove("entering", "entering-from-cover"), SHOW_WITHOUT_SCRIPT_AFTER_MS);
    </script>
    <link rel="stylesheet" href="/src/styles/global.css" />
    <script type="module" src="/src/main.ts"></script>
  </head>
  <body>
    <main>
${renderHero(page, ui)}
${renderExplanation(page, explanation)}
${renderDrawer(page)}
      <div class="visually-hidden" aria-live="polite" aria-atomic="true" data-announcer></div>
    </main>
${renderFooter(page)}
  </body>
</html>
`;
}

function renderHero(page: PageText, ui: UiText): string {
  return `      <section class="hero" data-state="idle" aria-label="${page.tunerLabel}">
        <canvas class="hero-background" aria-hidden="true"></canvas>

        <header class="top">
          <div class="brand">
            <svg class="brand-symbol" viewBox="20 24 216 208" aria-hidden="true">
              <path class="brand-symbol-peak" d="M36 216L128 40L220 216" />
              <path class="brand-symbol-pointer" d="M104 168H152L128 214Z" />
            </svg>
            <span class="brand-name">Afino</span>
          </div>
          <div class="top-links">
            <a class="how-link" href="#${page.explanationAnchor}">${page.howItWorksLink}<svg class="text-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14" /><path d="m19 12-7 7-7-7" /></svg></a>
${renderLanguageMenu(page)}
${renderRepositoryIconLink(page)}
          </div>
        </header>

        <div class="center">
          <div class="ring">
            <svg viewBox="0 0 300 300" aria-hidden="true">
              <circle class="ripple" cx="150" cy="150" r="142" />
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

          <div class="controls">
            <button class="preset-button" type="button" popovertarget="preset-menu" aria-haspopup="menu">
              <span class="preset-name">${ui.presets.guitar}</span>${SELECT_CHEVRON_HTML}
            </button>
            <div class="popover preset-menu" id="preset-menu" popover role="menu" aria-label="${page.presetMenuLabel}"></div>

            <button class="a4-button" type="button" popovertarget="a4-panel" aria-label="${ui.a4ButtonLabel(A4_STANDARD_FREQUENCY)}">
              <span>A4 · <span class="a4-value">${A4_STANDARD_FREQUENCY}</span> Hz</span>${SELECT_CHEVRON_HTML}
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
          <ol class="strings" aria-label="${page.stringsLabel}">${STRING_PLACEHOLDER_HTML}</ol>
          <p class="hint">${ui.privacy}</p>
        </div>

        <div class="algorithm-launcher">
          <div class="launcher-buttons">
            <button class="algorithm-button" type="button" aria-controls="algorithm-drawer" aria-expanded="false">
              <canvas class="teaser" aria-hidden="true"></canvas>
              ${page.seeAlgorithm}
            </button>
            <button class="sand-button" type="button" aria-pressed="true" aria-label="${page.sandButtonLabel}" title="${page.sandButtonLabel}">${SAND_ICON_HTML}</button>
          </div>
          <button class="install-button" type="button" hidden>${ui.install.button}</button>
          <p class="install-hint" hidden></p>
        </div>
      </section>`;
}

/** The language switch: an icon that opens a menu with a link to each language's page. */
function renderLanguageMenu(page: PageText): string {
  const links = LANGUAGES.map((language) => {
    const htmlLang = HTML_LANG_BY_LANGUAGE[language];
    const currentPage = language === page.language ? ' aria-current="page"' : "";
    return `              <a class="menu-item" href="/${language}/" data-language="${language}" lang="${htmlLang}" hreflang="${htmlLang}"${currentPage}>${LANGUAGE_NAMES[language]}</a>`;
  }).join("\n");
  return `            <button class="top-icon language-button" type="button" popovertarget="language-menu" aria-expanded="false" aria-label="${page.languageMenuLabel}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TRANSLATE_ICON_PATH}" /></svg>
            </button>
            <nav class="popover language-menu" id="language-menu" popover aria-label="${page.languageMenuLabel}">
${links}
            </nav>`;
}

/** The source on GitHub, as an icon, in the top row and the footer. */
function renderRepositoryIconLink(page: PageText): string {
  return `            <a class="top-icon" href="${REPOSITORY_URL}" target="_blank" rel="noopener" aria-label="${page.repositoryLink}">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="${GITHUB_MARK_PATH}" /></svg>
            </a>`;
}

function renderExplanation(page: PageText, explanation: Explanation): string {
  const blocks = explanation.blocks.map((block, index) => renderExplanationBlock(block, index + 1)).join("\n");
  return `      <article class="explanation" id="${page.explanationAnchor}" aria-labelledby="explanation-title">
        <div class="label">${page.explanationLabel}</div>
        <h2 id="explanation-title">${escapeHtml(explanation.title)}</h2>
${blocks}
      </article>`;
}

function renderExplanationBlock(block: ExplanationBlock, blockNumber: number): string {
  const paragraphs = block.paragraphs.map((paragraph) => `          <p>${paragraph}</p>`).join("\n");
  const termTips = block.terms
    .map(
      (term) => `
          <div class="popover term-tip" id="${termTipId(term.key)}" popover>${escapeHtml(term.definition)}</div>`,
    )
    .join("");
  const liveLink = block.liveLink
    ? `\n            <button class="live-link" type="button" data-open-drawer="${block.liveLink.tab}" aria-controls="algorithm-drawer">${escapeHtml(block.liveLink.text)}</button>`
    : "";
  // A small ring that fills during the pause before the illustration plays again.
  const replayCountdown = `
            <svg class="replay-countdown" viewBox="0 0 20 20" aria-hidden="true">
              <circle class="countdown-track" cx="10" cy="10" r="8" />
              <circle class="countdown-fill" cx="10" cy="10" r="8" pathLength="100" />
            </svg>`;
  return `        <section class="explanation-block">
          <div class="block-number">${String(blockNumber).padStart(BLOCK_NUMBER_DIGITS, "0")}</div>
          <h3>${escapeHtml(block.title)}</h3>
${paragraphs}${termTips}
          <canvas class="illustration" data-figure="${block.figure}" aria-hidden="true"></canvas>
          <div class="illustration-actions">${liveLink}${replayCountdown}
          </div>
        </section>`;
}

function renderFooter(page: PageText): string {
  return `    <footer class="site-footer">
      <p class="made-by">${page.madeBy} <a href="${PORTFOLIO_URL}" target="_blank">thebarba.dev<svg class="text-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10v10" /><path d="M7 17 17 7" /></svg></a></p>
${renderRepositoryIconLink(page)}
    </footer>`;
}

/** The copy comes from Markdown files, so it's escaped before going into the HTML. */
function escapeHtml(text: string): string {
  const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
  return text.replace(/[&<>"]/g, (character) => ENTITIES[character] ?? character);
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
