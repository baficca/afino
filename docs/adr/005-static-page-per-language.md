# ADR 005 - A static page per language, with a language cover at / | 2026-12-19

- **Status:** Accepted
- **Area:** i18n

## Context

The tuner has to be available in Portuguese and English, and work offline.

## Decision

- `/pt/` and `/en/` are static pages generated at build time, fully translated.
- `/` is a cover page to pick a language, shown only on the first visit. The choice is saved in `localStorage`, and an inline script redirects to it before anything renders.

## Why

The tuner has to be available in Portuguese and English and work offline, where there is no server to choose the language.

## Alternatives considered

- **One language only:** limits reach.
- **Translated UI, Portuguese explanation first:** would postpone the English text.
- **A server redirect from `/` to `/pt/`:** the server isn't there offline.
- **Showing the cover on every visit:** one extra click every time.
- **Only a language switch inside the app:** works offline, but gives no first choice.

## Pros

- Each language is complete HTML from the start.
- Works offline, with no server logic: the redirect is in a cached page.

## Cons

- The first visit takes one more click.
- The cover is written by hand, so a new language has to be added to it too.
