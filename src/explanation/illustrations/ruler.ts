// 08 · A note ruler with a pointer: Hz → the nearest note → how many cents away.

import { frequencyOfMidiNumber, nearestNote, noteFromMidiNumber, parseNoteName } from "../../dsp/notes";
import { A4_STANDARD_FREQUENCY } from "../../tuner/settings";
import { withAlpha } from "../../ui/colors";
import { drawLabel, fillDot, type Illustration, NOTE_FONT, stepProgress, strokeLine } from "../illustration";

/** The notes on the ruler, from G2 to B2, with A2 (the open A string) as the target. */
const FIRST_NOTE = parseNoteName("G2");
const LAST_NOTE = parseNoteName("B2");
const TARGET_NOTE = parseNoteName("A2");
/** The ruler spans these frequencies, in Hz, on a logarithmic scale like the ear's. */
const LOWEST_FREQUENCY = 96;
const HIGHEST_FREQUENCY = 126;
/** The pointer slides from a flat reading toward the note, but stops short of it. */
const POINTER_START_FREQUENCY = 104.5;
const POINTER_END_FREQUENCY = 108.9;
const POINTER_START = 0.3;
const POINTER_DURATION = 2.5;
const SIDE_MARGIN = 20;
/** The ruler's line, as a fraction of the canvas height from the top. */
const RULER_Y_FRACTION = 0.62;
const TICK_HALF_LENGTH = 14;
const TARGET_TICK_WIDTH = 2;
const NOTE_NAME_BELOW_RULER = 34;
const FREQUENCY_BELOW_RULER = 50;
/** The shaded gap between the pointer and the target note. */
const GAP_HALF_HEIGHT = 10;
const GAP_OPACITY = 0.15;
const POINTER_TOP = 22;
const POINTER_WIDTH = 2;
const POINTER_DOT_RADIUS = 4.5;
const READING_LABEL_Y = 16;
/** The reading stays centered over the pointer, but never closer than this to either edge. */
const READING_EDGE_CLEARANCE = 120;

const SUBSCRIPT_DIGITS = "₀₁₂₃₄₅₆₇₈₉";
/** "A" and 2 → "A₂", as the note is written elsewhere on the page. */
function noteWithSubscriptOctave(letter: string, octave: number): string {
  const subscriptOctave = [...String(octave)].map((digit) => SUBSCRIPT_DIGITS[Number(digit)]).join("");
  return `${letter}${subscriptOctave}`;
}

export const rulerIllustration: Illustration = {
  // Ends when the pointer stops.
  duration: POINTER_START + POINTER_DURATION,
  draw({ context, width, height, colors, text, formatDecimal }, elapsedSeconds) {
    const octavesShown = Math.log2(HIGHEST_FREQUENCY / LOWEST_FREQUENCY);
    const xOfFrequency = (frequency: number) =>
      SIDE_MARGIN + (Math.log2(frequency / LOWEST_FREQUENCY) / octavesShown) * (width - 2 * SIDE_MARGIN);
    const rulerY = height * RULER_Y_FRACTION;
    strokeLine(
      context,
      [
        [0, rulerY],
        [width, rulerY],
      ],
      colors.border,
      1,
    );

    for (let midiNumber = FIRST_NOTE; midiNumber <= LAST_NOTE; midiNumber++) {
      const note = noteFromMidiNumber(midiNumber);
      const noteFrequency = frequencyOfMidiNumber(midiNumber, A4_STANDARD_FREQUENCY);
      const x = xOfFrequency(noteFrequency);
      const isTarget = midiNumber === TARGET_NOTE;
      const color = isTarget ? colors.foreground : colors.muted;
      strokeLine(
        context,
        [
          [x, rulerY - TICK_HALF_LENGTH],
          [x, rulerY + TICK_HALF_LENGTH],
        ],
        color,
        isTarget ? TARGET_TICK_WIDTH : 1,
      );
      context.font = NOTE_FONT;
      context.fillStyle = color;
      context.textAlign = "center";
      context.fillText(noteWithSubscriptOctave(note.letter, note.octave), x, rulerY + NOTE_NAME_BELOW_RULER);
      drawLabel(context, formatDecimal(noteFrequency, 1), x, rulerY + FREQUENCY_BELOW_RULER, colors.muted, "center");
    }

    const pointerProgress = stepProgress(elapsedSeconds, POINTER_START, POINTER_DURATION);
    const pointerFrequency =
      POINTER_START_FREQUENCY + pointerProgress * (POINTER_END_FREQUENCY - POINTER_START_FREQUENCY);
    const pointerX = xOfFrequency(pointerFrequency);
    const reading = nearestNote(pointerFrequency, A4_STANDARD_FREQUENCY);
    const targetX = xOfFrequency(frequencyOfMidiNumber(reading.note.midiNumber, A4_STANDARD_FREQUENCY));

    context.fillStyle = withAlpha(colors.primary, GAP_OPACITY);
    context.fillRect(
      Math.min(pointerX, targetX),
      rulerY - GAP_HALF_HEIGHT,
      Math.abs(targetX - pointerX),
      2 * GAP_HALF_HEIGHT,
    );
    strokeLine(
      context,
      [
        [pointerX, POINTER_TOP],
        [pointerX, rulerY],
      ],
      colors.primary,
      POINTER_WIDTH,
    );
    fillDot(context, pointerX, rulerY, POINTER_DOT_RADIUS, colors.primary);

    const sign = reading.cents < 0 ? "−" : "+";
    const readingLabel = text.frequencyToNote(
      formatDecimal(pointerFrequency, 1),
      noteWithSubscriptOctave(reading.note.letter, reading.note.octave),
      `${sign}${formatDecimal(Math.abs(reading.cents), 0)}`,
    );
    const clearance = Math.min(READING_EDGE_CLEARANCE, width / 2);
    const readingX = Math.min(Math.max(pointerX, clearance), width - clearance);
    drawLabel(context, readingLabel, readingX, READING_LABEL_Y, colors.primaryTint, "center");
  },
};
