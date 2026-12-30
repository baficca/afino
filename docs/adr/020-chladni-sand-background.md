# ADR 020 - Chladni sand and a crown of bars behind the tuner | 2026-12-30

- **Status:** Accepted
- **Area:** UI
- **Amends:** [ADR 012](012-immersive-layout.md)

## Context

The live wave behind the tuner crossed the ring, the readout, and the controls, and got in the way of reading them. With no sound, it was a flat line across the screen that meant nothing. The background should feel premium and set the top of the page apart from the rest.

## Decision

Two things replace the wave:

- **A crown of thin bars** around the ring shows the sound's spectrum, lows at the bottom and highs at the top, mirrored left and right. It's the volume indicator, so the ring's halo is gone.
- **Chladni sand:** grains across the hero gather into a symmetric figure while a note sounds, like sand on a vibrating plate. Out of tune, the figure is wide and trembles; in tune, it's sharp and still. In silence, the grains rest on a regular grid.

The sand fades out around everything that's read or pressed, and before the bottom of the hero. A button beside "See the algorithm" turns it off, and the choice is saved on the device. With reduced motion, neither the sand nor the button is shown. The crown always stays.

## Why

It reacts to the tuning instead of decorating, it's about vibration like the explanation below it, and in silence it rests as a quiet grid.

## Alternatives considered

- **Keeping the wave:** it crosses the text, and is a flat line in silence.
- **Around the ring,** instead of the bars: a strobe ring (the wave wrapped around it, turning while out of tune), an aura of light, or ripples on each pluck. The bars were the most pleasing; the reasons against the others were not recorded.
- **Behind the ring,** instead of the sand: a grid of dots rippling from the ring (safer, less distinctive), six strings with the played one vibrating (literal, and the ring hides the best part), or the crown alone (reason not recorded).

## Pros

- Nothing passes behind text.
- The background shows how close the note is, not only that there's sound.
- At rest, nothing is redrawn.

## Cons

- More drawing per frame than a single line, and a second spectrum analysis on the main thread.
- The figures are only an aesthetic match to the notes, not a measurement of the instrument.
- One more button and one more saved setting.
