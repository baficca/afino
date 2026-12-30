# ADR 001 - Chromatic engine with instrument presets and automatic string detection | 2026-12-19

- **Status:** Accepted
- **Area:** Audio

## Context

The tuner should serve more than one instrument. For now, only a nylon-string classical guitar is available to test it.

## Decision

- The engine is always chromatic. Presets are a layer on top of it.
- Presets: guitar (the default, one entry for classical and electric, which share a tuning), cavaquinho, ukulele, 4-string bass, and 5-string bass. A separate entry, "Chromatic · any instrument", has no strings.
- With a preset, the target is always the string nearest to the detected pitch, in cents. The string row only shows it; it can't be tapped.
- The reference A4 can be set from 415 to 466 Hz.

## Why

The tuner should serve any instrument, and everyday tuning shouldn't take a tap. Choosing a string by hand is not something a tuner needs to ask.

## Alternatives considered

- **Chromatic only:** covers everything, but asks more reading from the player.
- **Guitar only:** the simplest to use, but limits the project.
- **Calling the free mode "Auto":** reads as "detect which of these instruments I'm playing".
- **Choosing the string by hand:** no ambiguity, but one tap per string with the instrument in your lap.
- **Automatic, with an optional manual pin:** would handle a new string tuned far below its note. Not wanted: tuners work well without it, and there is no reason to choose a string by hand.

## Pros

- Everyday tuning needs no taps.
- Any instrument can be tuned, with or without a preset.
- A preset is only a list of strings on top of the same engine.

## Cons

- A string that is very far off can be closer to its neighbour, and is then measured against the wrong target.
