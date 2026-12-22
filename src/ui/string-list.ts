// The row of strings under the ring. It always takes the height of one string,
// even before the script fills it in and in chromatic mode (no strings), so
// the ring, centered with it, never moves. Plain markup, so the build can use
// it in the static page too.

/** A string's dot and name, the same in every preset. */
export function stringContentHtml(letter: string, octave: number): string {
  return `<i aria-hidden="true"></i><span>${letter}<sub>${octave}</sub></span>`;
}

/** Any string name works: the placeholder is only there for its height. */
const PLACEHOLDER_LETTER = "E";
const PLACEHOLDER_OCTAVE = 2;

/** Holds the row's height when there are no strings to show: invisible, and hidden from screen readers. */
export const STRING_PLACEHOLDER_HTML = `<li class="string-placeholder" aria-hidden="true">${stringContentHtml(PLACEHOLDER_LETTER, PLACEHOLDER_OCTAVE)}</li>`;
