# Pitch detection

How sound becomes a note on screen. The reasons behind the larger choices are in the [technical decisions](technical-decisions.md).

## Overview

```mermaid
flowchart TB
    microphone(["Microphone, voice processing off"])

    subgraph worklet["AudioWorklet, on the audio thread, every 1024 samples"]
        window["Latest 4096 samples"]
        onset["Onset: did a new sound start?"]
        yin["YIN: difference, CMNDF, dips"]
        tracker["Period tracker: stay on the plucked string"]
        spectrum["FFT spectrum, only for the comparison tab"]

        window --> onset
        window --> yin
        yin --> tracker
        onset -- time since onset --> tracker
        window -.-> spectrum
    end

    subgraph page["Page, on the main thread"]
        display["Display logic: gate, attack, note, confirm, smooth, in tune, hold"]
        screen(["Tuner on screen"])
        charts(["Charts in the drawer"])

        display --> screen
    end

    microphone --> window
    tracker -- frame --> display
    tracker -. analysis, when the drawer asks .-> charts
    spectrum -.-> charts
```

The worklet runs on the audio thread and posts one frame per reading. The UI only sees frames (`src/pitch/types.ts`).

## Capture

`src/pitch/microphone.ts` asks for a mono stream with echo cancellation, noise suppression, automatic gain, and voice isolation off. They are made for speech and would filter, gate, and re-level the signal. Browsers treat these as preferences, so the code reads back what the track really does and asks once more for anything still on.

The `AudioContext` is created before the first `await`, while the tap still counts as a user gesture. Firefox refuses a microphone whose sample rate differs from the context's, so the context is then recreated at the microphone's rate.

## The worklet

`src/pitch/pitch-worklet.ts` keeps the latest 4096 samples in a ring buffer and analyzes them every 1024 new ones: at 48 kHz, an 85 ms window read about 47 times a second.

**Onset.** A sound starts when the level of the newest 1024 samples at least doubles and reaches a minimum. This catches a new pluck even while the previous note still rings. The time since the onset goes with every frame.

## YIN

`src/dsp/yin.ts` looks for the period: how many samples it takes for the wave to repeat.

1. **Difference function.** For each shift (lag), how different the wave is from a shifted copy of itself. It is computed with the FFT, which gives the same numbers as the direct double loop in far fewer operations, so it fits the audio thread's time budget.
2. **Cumulative mean normalized difference (CMNDF).** Each value divided by the average of those before it. Volume stops mattering, and the trivial match at lag 0 goes away.
3. **Absolute threshold.** The first dip below 0.15 wins, even if a later one is deeper. Later dips are multiples of the period, so this avoids octave errors.
4. **Octave check.** On a thick nylon string heard through a phone, the 2nd harmonic is much stronger than the note, and the half-period dip can pass the threshold. If the CMNDF at twice the lag is under half its value at that dip, the longer period wins. This was added when G3 read as G4, shown as a badly sharp E.
5. **Parabolic interpolation.** A parabola through the dip and its neighbours finds the minimum between two samples.
6. **Last repetition.** The period is measured again at the furthest repetition that fits the window and divided by the number of periods, which divides the error too. It does nothing for the lowest notes, where only one period fits.

Frequency is the sample rate divided by the period. Confidence is 1 minus the CMNDF at the dip.

The octave check at work, on a G3 whose fundamental is much weaker than its 2nd harmonic:

![CMNDF of a weak-fundamental G3: the dip at 2.54 ms is under the threshold, the dip at 5.10 ms is much deeper](images/octave-check.svg)

The curve comes from `yin.ts` on a generated signal (harmonics 1 to 4 at 0.15, 1, 0.2, and 0.4, the case in `yin.test.ts`), not from a recording. The dip at 2.54 ms has a CMNDF of 0.10, and the one at 5.10 ms is practically 0.

## Following the plucked string

Strings that share harmonics make each other vibrate. E4 is the 3rd harmonic of A2; G3 and D3 meet as well. The mixture repeats at a multiple of the plucked string's period, and plain YIN reports that, for many readings in a row, since consecutive windows share most samples.

`src/pitch/period-tracker.ts` handles it:

- In the first 0.1 s after an onset, use plain YIN and lock nothing.
- After that, take the deepest dip within a semitone of the locked period, with a looser threshold. It follows the string while the peg turns.
- A plain reading at a multiple of that period is the mixture and is not used.
- If plain YIN clearly finds something else, including a fraction of the locked period, switch to it.
- If the locked string has faded from a mixture, pick the clearest string among the mixture's fractions (up to 1/6).

## Spectrum

`src/dsp/spectrum.ts` applies a Hann window, pads with zeros to four times the length (a smoother curve, not more resolution), runs the hand-written radix-2 FFT (`src/dsp/fft.ts`), and finds the tallest peak. It only feeds the "Compare with FFT" tab, and only runs while that tab is open.

## From reading to screen

`src/tuner/display.ts`, in order:

1. **Volume gate:** quieter frames are ignored.
2. **Attack:** frames in the first 0.1 s of a sound are ignored.
3. **Note:** the nearest preset string, or the nearest chromatic note (`src/dsp/notes.ts`, equal temperament, scientific pitch, sharps only).
4. **Confirmation:** a different note must appear 3 times in a row, so a stray reading doesn't show or reset the smoothing.
5. **Smoothing:** a median of the last readings, then a moving average, both in cents. A confirmed new note starts fresh.
6. **In tune:** within ±3 cents for 300 ms the ring closes, and the string is marked as tuned. It takes more than ±4 cents to leave, so it doesn't flicker.
7. **Hold:** with no reading, the last note fades for 1.5 s, then the screen returns to idle.

The drawer's charts are smoothed separately, so they don't flicker.

## Values

The engine's are in `src/pitch/engine-settings.ts`, the display's in `DISPLAY` (`src/tuner/display.ts`). The tests use the same engine values.

| Value | Setting | What it is for |
|---|---|---|
| Window | 4096 samples | Holds several periods of low notes; detection down to 30 Hz needs lags of about 1600 samples |
| Hop | 1024 samples | A reading about every 21 ms. The display counts in readings, so this also sets the confirmation and smoothing times |
| Range | 30 to 1500 Hz | From below the 5-string bass's B0 (30.87 Hz) to above the highest preset string |
| YIN threshold | 0.15 | How clear a repetition must be to count as the period |
| Tracking threshold | 0.4 | Looser, because another string ringing makes the dip shallower |
| Lock delay | 0.1 s | Covers the window, so the locked period comes only from the new sound |
| Multiple tolerance | 3% | How close to a whole multiple of the locked period still counts as the mixture |
| Mixture search | up to 6 | A fourth repeats every 4 periods, a major third every 5; 6 leaves margin |
| Onset rise, minimum level | 2×, 0.005 RMS | What counts as a new pluck; the minimum keeps noise near silence out |
| Volume gate | 0.004 RMS | Sits between room noise (about 0.001 on a phone) and a soft string (high E, about 0.017) |
| Attack skipped | 0.1 s | Keeps the previous sound out of the window |
| Readings to confirm | 3 (about 60 ms) | Discards stray readings from noise and sympathetic strings |
| In-tune zone | ±3 cents | The ear hardly tells apart differences below about 5 |
| Hysteresis | 1 cent | Stops flicker at the edge |
| Time to settle | 300 ms | Stops flicker while passing through the zone |
| Hold | 1.5 s | Avoids blinking between plucks without showing a dead note for long |
| Median window | 9 readings | Steadies the needle |
| Moving average weight | 0.15 | Steadies the needle; a lower weight is smoother and slower |

## Calibrating with `?debug`

Add `?debug` to the address to see the raw engine values: frequency, confidence, level against the gate, the quietest level of the last 3 s (room noise), time since onset, the latest notes with the discarded ones marked, and which browser voice filters are on.

## Tests

`src/dsp/yin.test.ts` checks every preset string at 48 and 44.1 kHz, as a pure sine and with a dominant 2nd harmonic, slightly flat and sharp, with an error under 0.5 cents. Other tests cover the tracker, onset, spectrum, notes, and display logic.

## Known limits

- Only a nylon-string classical guitar, on a phone, has been tried. The other presets are checked with synthetic signals.
- The low E with another string ringing loudly can be tens of cents off: only about 2.7 of its periods fit the window.
- A quiet string (usually the high E) played while another rings loudly may need a few plucks.
