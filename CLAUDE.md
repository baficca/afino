# Code

Write code a reviewer can read cold: every name and number says what it is without tracing where it came from.

- **Descriptive names** for variables, functions, parameters, types, and CSS classes: `positionInOctave`, `a4Frequency`, `medianCents`, `frequencyOfMidiNumber`. Spell words out in full; the only short names are `x`/`y` for canvas coordinates.
- **Named constants** for every number with meaning, with a comment saying what it is and, when it isn't obvious, where it comes from: `A4_MIDI_NUMBER = 69`, `SEMITONES_PER_OCTAVE = 12`. Literals stay only for 0, 1, and array indices.
- **Formulas as named steps.** Break a formula into intermediate values whose names explain it (`semitonesFromA4` → `exactMidiNumber` → `nearestMidiNumber`), and give a domain concept its own function (`easeOutCubic`, `degreesToRadians`).

This applies to tests too.

# Commits

Commit in small, atomic steps: one logical change per commit (a module with its tests, a view with its stylesheet), never a whole phase or feature at once. Order the commits by dependency so each one typechecks and passes the tests on its own.

Show the user the full list (message and files of each commit) and wait for approval before committing.

Write messages in [Conventional Commits](https://www.conventionalcommits.org/) format: `type: description` (e.g. `feat: add tuner ring`, `docs: add README`).
