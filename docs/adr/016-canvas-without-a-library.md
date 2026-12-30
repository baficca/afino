# ADR 016 - Draw with the Canvas API, no drawing library | 2026-12-21

- **Status:** Accepted
- **Area:** UI

## Context

The illustrations and charts are drawn on canvas. Each illustration is a function of the elapsed time.

## Decision

The drawings use the Canvas API directly, with a few shared helpers.

## Why

Each drawing is a function of time, which the Canvas API handles directly. A library would add weight to an offline app and save only a few lines.

## Alternatives considered

- **p5.js, Konva, Pixi, Two.js:** built around a persistent scene or global state, which fights redrawing from time, and add weight to an offline app.
- **GSAP:** the progress of a step is already a few lines.
- **d3-scale, d3-shape:** would save only a few lines per drawing.

## Pros

- No drawing library to download or cache.
- The final frame (for reduced motion), replay, and tests come for free from drawing by time.

## Cons

- Shapes, scales, and timing are written by hand.
