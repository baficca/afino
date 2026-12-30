# ADR 002 - Hand-written YIN for pitch, FFT only as a comparison | 2026-12-19

- **Status:** Accepted
- **Area:** Audio
- **Amended by:** [ADR 013](013-follow-the-plucked-string.md)

## Context

The tuner must handle low bass strings and nylon guitar strings, whose 2nd harmonic is often louder than the note. The project also has to show how detection works, so that anyone can learn from it.

## Decision

Pitch is detected with YIN (de Cheveigné and Kawahara, 2002), written by hand. A radix-2 FFT, also written by hand, shows live why the tallest peak of the spectrum is not always the note.

## Why

On nylon strings the 2nd harmonic is often louder than the note, so the loudest frequency gives the wrong answer, and YIN looks for the period instead. Written by hand, every step can be shown and explained to anyone.

## Alternatives considered

- **Tallest FFT peak:** at 48 kHz with 4096 samples each bin is about 11.7 Hz, more than a semitone at the low B (30.87 Hz), and it picks the wrong octave when a harmonic dominates.
- **Plain autocorrelation:** octave errors, and no clear confidence value.
- **McLeod (MPM):** very good for strings, but harder to explain step by step.
- **Comparing several algorithms side by side:** more impressive, but more scope.

## Pros

- Finds the note even when a harmonic is louder than it.
- Every step of the detector can be drawn and explained.
- Gives a confidence value for each reading.
- No signal processing library to depend on.

## Cons

- The detector and the FFT are the project's own code to maintain and test.
- Real strings needed additions to plain YIN: see [pitch detection](../pitch-detection.md).
