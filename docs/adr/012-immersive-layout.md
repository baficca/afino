# ADR 012 - Immersive tuner with the algorithm in a closed drawer | 2026-12-19

- **Status:** Accepted
- **Area:** UI
- **Amended by:** [ADR 020](020-chladni-sand-background.md)

## Context

The screen has to be simple for tuning and still show off the live charts. Three layouts were prototyped.

## Decision

A full-screen tuner: live wave in the background, a ring in the middle, the strings below it. The live charts are in a drawer that starts closed at every size (a side sheet on desktop, a bottom sheet on mobile), with a YIN tab and a "Compare with FFT" tab. A link at the top leads to the explanation. The drawer's open state isn't saved, only the last tab.

## Why

It was the most visually pleasing of the three: it reads clearly as a tuner without the usual tuner layout.

## Alternatives considered

- **An arc gauge** with the charts beside it.
- **A sliding cents ruler** with the charts in a wide band below.
- **Charts open by default on desktop:** the plan before the prototype.

## Pros

- Reads clearly as a tuner, with a layout of its own.
- The live charts are there without competing with tuning.
- With the drawer closed, only the background and the button's small wave are drawn.

## Cons

- The charts take a tap to be seen.
