# ADR 007 - Colors follow the system, with no theme toggle | 2026-12-19

- **Status:** Accepted
- **Area:** UI

## Context

Afino needs light and dark looks and its own fonts.

## Decision

Two palettes, light and dark, chosen by the system through `light-dark()`. The in-tune state uses the primary color. Fonts are Geist and Commit Mono, self-hosted.

## Why

The system setting already says which theme the visitor wants, so there is no need for one more control.

## Alternatives considered

- **Dark only:** natural for a tuner and half the design work.
- **A manual toggle on top of the system setting:** one more control.
- **Green for "in tune":** the primary color keeps the identity, and the ring closing carries the meaning, which also helps with red-green color blindness.

## Pros

- Matches the visitor's system setting.
- No toggle to build or remember.
- In tune doesn't depend on telling red from green.

## Cons

- The visitor can't pick a theme other than the system's.
- Canvases don't read CSS on their own: they resolve the variables and redraw when the theme changes.
