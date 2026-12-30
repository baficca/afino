# ADR 019 - No synthetic signal generator | 2026-12-29

- **Status:** Accepted
- **Area:** UI
- **Amends:** [ADR 004](004-conceptual-explanation.md)

## Context

An interactive generator (frequency and harmonic strengths feeding the charts) had been left for later.

## Decision

The generator is not built.

## Why

A synthetic signal always lands on the exact note, so it would show nothing that the illustrations and the live drawer don't.

## Alternatives considered

- **Building it** as a later step, after the deploy.

## Pros

- Less code to build and maintain.
- A synthetic signal always lands on the exact note, so it would have shown nothing that the illustrations and the live drawer don't.

## Cons

- The live charts need a microphone.
