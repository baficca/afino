# Technical decisions

An architecture decision record (ADR) is a short note on one decision: what was going on, what was chosen, what else was on the table, and what follows from it. Only decisions with a real alternative or a lasting consequence get one. For how things work today, see [pitch detection](pitch-detection.md) and [architecture](architecture.md).

## Adding one

1. Create `adr/NNN-short-title.md` with the next number. Numbers follow the date of the decision.
2. Title it `# ADR NNN - Title | YYYY-MM-DD`, then list **Status** (`Accepted` or `Superseded`) and **Area** (`Audio`, `UI`, `Build`, `i18n`, `PWA`, or `Infra`).
3. Write the sections **Context**, **Decision**, **Why** (what settled it, in one to three sentences), **Alternatives considered**, **Pros**, and **Cons**. If something isn't known, write "not recorded".
4. If it replaces a decision, add `Supersedes ADR 00X` to the new one, and set the old one to `Superseded` with `Superseded by ADR 00Y`. If it changes only part, use `Amends` and `Amended by`; the old one stays `Accepted`. Link both ways, and leave the rest of the old record as it was.
5. Add a row below.

## Records

| ADR | Title | Date | Area | Status |
|---|---|---|---|---|
| [001](adr/001-chromatic-engine-with-presets.md) | [Chromatic engine with instrument presets and automatic string detection](adr/001-chromatic-engine-with-presets.md) | 2026-12-19 | Audio | Accepted |
| [002](adr/002-yin-pitch-detection.md) | [Hand-written YIN for pitch, FFT only as a comparison](adr/002-yin-pitch-detection.md) | 2026-12-19 | Audio | Accepted |
| [003](adr/003-vanilla-typescript-and-vite.md) | [Vanilla TypeScript and native CSS on Vite, no framework](adr/003-vanilla-typescript-and-vite.md) | 2026-12-19 | Build | Accepted |
| [004](adr/004-conceptual-explanation.md) | [Conceptual explanation with scripted illustrations, no formulas](adr/004-conceptual-explanation.md) | 2026-12-19 | UI | Accepted |
| [005](adr/005-static-page-per-language.md) | [A static page per language, with a language cover at /](adr/005-static-page-per-language.md) | 2026-12-19 | i18n | Accepted |
| [006](adr/006-single-manifest-and-service-worker.md) | [One manifest and one service worker at the root](adr/006-single-manifest-and-service-worker.md) | 2026-12-19 | PWA | Accepted |
| [007](adr/007-system-color-theme.md) | [Colors follow the system, with no theme toggle](adr/007-system-color-theme.md) | 2026-12-19 | UI | Accepted |
| [008](adr/008-start-from-a-button.md) | [Microphone starts from a button, not on page load](adr/008-start-from-a-button.md) | 2026-12-19 | UI | Accepted |
| [009](adr/009-static-site-with-configurable-address.md) | [Static site, address set at build time](adr/009-static-site-with-configurable-address.md) | 2026-12-19 | Infra | Accepted |
| [010](adr/010-everything-runs-on-the-device.md) | [Everything runs on the user's device](adr/010-everything-runs-on-the-device.md) | 2026-12-19 | Audio | Accepted |
| [011](adr/011-install-prompt.md) | [Install button where available, home screen hint after use](adr/011-install-prompt.md) | 2026-12-19 | PWA | Accepted |
| [012](adr/012-immersive-layout.md) | [Immersive tuner with the algorithm in a closed drawer](adr/012-immersive-layout.md) | 2026-12-19 | UI | Accepted |
| [013](adr/013-follow-the-plucked-string.md) | [Follow the plucked string while other strings ring](adr/013-follow-the-plucked-string.md) | 2026-12-20 | Audio | Accepted |
| [014](adr/014-vite-plugin-for-language-pages.md) | [Render the language pages with a custom Vite plugin](adr/014-vite-plugin-for-language-pages.md) | 2026-12-21 | Build | Accepted |
| [015](adr/015-markdown-with-marked.md) | [Read the explanation with marked instead of our own parser](adr/015-markdown-with-marked.md) | 2026-12-21 | Build | Accepted |
| [016](adr/016-canvas-without-a-library.md) | [Draw with the Canvas API, no drawing library](adr/016-canvas-without-a-library.md) | 2026-12-21 | UI | Accepted |
| [017](adr/017-update-on-next-launch.md) | [A new version takes over on the next launch](adr/017-update-on-next-launch.md) | 2026-12-22 | PWA | Accepted |
| [018](adr/018-entrances-with-web-animations.md) | [Entrances with the Web Animations API, no GSAP](adr/018-entrances-with-web-animations.md) | 2026-12-22 | UI | Accepted |
| [019](adr/019-no-synthetic-generator.md) | [No synthetic signal generator](adr/019-no-synthetic-generator.md) | 2026-12-29 | UI | Accepted |
| [020](adr/020-chladni-sand-background.md) | [Chladni sand and a crown of bars behind the tuner](adr/020-chladni-sand-background.md) | 2026-12-30 | UI | Accepted |
