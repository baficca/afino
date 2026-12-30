# ADR 006 - One manifest and one service worker at the root | 2026-12-19

- **Status:** Accepted
- **Area:** PWA

## Context

With the redirect done by the cover itself, `/` is available offline, so the installed app can start there.

## Decision

One manifest with `id`, `start_url`, and `scope` set to `/`, and one service worker at the root that precaches every page.

## Why

The cover itself redirects to the saved language, so `/` works offline and one manifest is enough.

## Alternatives considered

- **A manifest per language** (`start_url` `/pt/` or `/en/`): needed while `/` was going to be a server redirect. No longer needed.
- **The service worker choosing the language:** moves logic into it to save a small file.

## Pros

- The installed app follows the saved language, even after the user changes it.
- Only one manifest and one service worker to maintain.

## Cons

- The manifest's name and description are the same for both languages, so the description is in English: it's the universal language, and one text can't follow the page's.
