# ADR 004 - Conceptual explanation with scripted illustrations, no formulas | 2026-12-19

- **Status:** Accepted
- **Area:** UI
- **Amended by:** [ADR 019](019-no-synthetic-generator.md)

## Context

The page explains how the tuner finds a note. It should teach anyone, and be readable by someone who doesn't know the math.

## Decision

A short, conceptual explanation below the tuner, with no formulas and no APIs, in eight blocks. Each block has an animated canvas illustration that takes no live input. How the project is built belongs in the repository.

## Why

The explanation is for everyone. Formulas and code would leave most people out.

## Alternatives considered

- **Formulas and code excerpts next to each chart:** so technical that only a few people could follow the explanation. The point is for it to be accessible to everyone.
- **A synthetic signal generator with controls:** left to be decided later.
- **Illustrations fed by the microphone:** impressive, but the signal keeps changing and is hard to study.
- **A last block about the engineering:** removed for the same reason as the APIs.

## Pros

- Readable without knowing the math.
- Illustrations are deterministic: each frame depends only on the elapsed time.
- The copy is plain Markdown, in `content/<language>/como-funciona.md`.

## Cons

- Someone who wants the formulas or the code has to go to the repository.
- The illustrations don't react to the visitor's own sound.
