# ADR 018 - Entrances with the Web Animations API, no GSAP | 2026-12-22

- **Status:** Accepted
- **Area:** UI
- **Amends:** [ADR 003](003-vanilla-typescript-and-vite.md)

## Context

The choreographed entrances had grown into CSS delays spread over two files and a timer in an inline script.

## Decision

Each entrance is a list of steps in TypeScript, played once with the Web Animations API. CSS keeps transitions, hover, state changes, and the view transition.

## Why

The entrances had become hard to follow and verify. In a project maintained with AI help, having one clear place for each matters more than a library.

## Alternatives considered

- **GSAP:** about 27 KB for a few sequences, and a second animation system writing the same properties as CSS. It can't do the cross-page transition.
- **Keeping CSS delays:** hard to follow and to verify. In a project maintained with AI help, one clear place matters more than the library.

## Pros

- Each entrance is in one place, as a list of steps.
- No animation library in the bundle.

## Cons

- The entrances depend on JavaScript.
- Pieces start hidden by a class set before the first frame, and need a timeout to show if the script never runs.
