# ADR 014 - Render the language pages with a custom Vite plugin | 2026-12-21

- **Status:** Accepted
- **Area:** Build

## Context

`/pt/` and `/en/` come from one TypeScript template and per-language text. Vite works from HTML files, and these pages don't exist on disk.

## Decision

A plugin in `build/` renders them: by middleware in dev, as virtual entries in the build. It also adds the canonical links and the hreflang links. The config loads the page module through Vite instead of importing `src/`, which had caused warnings.

## Why

The alternatives simplified too much and would lose things the existing code already does. Removing working code for that wasn't worth it.

## Alternatives considered

Reviewed on 2026-12-29, keeping the plugin:

- **Astro:** would remove the plugin, but it is a framework new to the project.
- **Eleventy:** Vite would still be needed, and the template and text conventions would stay.
- **A script writing the HTML files before Vite:** simpler, but the files can go stale and dev needs a second process.
- **Placeholder HTML files and a smaller plugin that fills them.**

## Pros

- No generated files in the working tree.
- Dev and build render the pages from the same template.

## Cons

- The plugin depends on details of Vite, and is the largest piece of build code.
