# ADR 013 - Follow the plucked string while other strings ring | 2026-12-20

- **Status:** Accepted
- **Area:** Audio
- **Amends:** [ADR 002](002-yin-pitch-detection.md)

## Context

On a nylon-string classical guitar, heard through a phone, other strings vibrate in sympathy. The sum of two strings repeats only when both do, so plain YIN reported that longer period: the high E read as A. Confirming and smoothing readings in the UI did not fix it.

## Decision

After the attack, the detector locks on the plucked string's period and looks for the dip near it. It drops readings that are multiples of that period, and lets go when plain YIN clearly finds another string. Details in [pitch detection](../pitch-detection.md#following-the-plucked-string).

## Why

With a real guitar the high E read as A, and confirming and smoothing readings in the UI did not fix it.

## Alternatives considered

- **A longer analysis window for low notes:** would help the low E, at the cost of latency.
- **Muting the other strings by hand:** a workaround, not a fix.

## Pros

- The plucked string is kept while others ring.
- The reading keeps following the string while the peg turns.

## Cons

- The detector keeps state between readings.
- A quiet string played while a louder one rings may take a few plucks.
- The low E with another string ringing loudly can still be some cents off.
