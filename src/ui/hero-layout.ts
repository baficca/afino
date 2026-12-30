// Where the hero's pieces are, for what's drawn behind them.

/** Side of the ring's SVG viewBox. Lengths in "ring units" are measured in it. */
const RING_VIEW_BOX_SIZE = 300;

/** Everything read or pressed in the hero besides the ring. */
const PIECE_SELECTOR =
  ".brand, .top-links, .controls, .strings, .hint, .algorithm-button, .install-button, .install-hint, .sand-button";

/** A piece's place, in CSS pixels from the hero's top left corner. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface RingPlace {
  centerX: number;
  centerY: number;
  /** CSS pixels per ring unit. */
  unit: number;
}

export interface HeroLayout {
  width: number;
  height: number;
  ring: RingPlace;
  pieces: readonly Box[];
}

export function measureHero(hero: HTMLElement): HeroLayout {
  const ringBox = layoutBox(hero.querySelector<HTMLElement>(".ring") as HTMLElement, hero);
  const pieces = [...hero.querySelectorAll<HTMLElement>(PIECE_SELECTOR)]
    .map((piece) => layoutBox(piece, hero))
    // Hidden, or without text.
    .filter((box) => box.width > 0 && box.height > 0);
  return {
    width: hero.clientWidth,
    height: hero.clientHeight,
    ring: {
      centerX: ringBox.left + ringBox.width / 2,
      centerY: ringBox.top + ringBox.height / 2,
      unit: ringBox.width / RING_VIEW_BOX_SIZE,
    },
    pieces,
  };
}

/**
 * Calls `onChange` whenever a piece moves: on resize, as the text changes, and
 * all along the drawer's opening, when the hero makes room for it.
 */
export function watchHeroLayout(hero: HTMLElement, onChange: () => void) {
  const observer = new ResizeObserver(onChange);
  // In this layout a piece only moves when the hero or another piece changes size.
  for (const element of [hero, ...hero.querySelectorAll(`.ring, ${PIECE_SELECTOR}`)]) observer.observe(element);
}

/**
 * An element's place in the layout. Unlike getBoundingClientRect, it leaves
 * out transforms, so the entrance and the settle pulse don't move it.
 */
function layoutBox(element: HTMLElement, hero: HTMLElement): Box {
  let left = 0;
  let top = 0;
  let ancestor: HTMLElement | null = element;
  while (ancestor && ancestor !== hero) {
    left += ancestor.offsetLeft;
    top += ancestor.offsetTop;
    ancestor = ancestor.offsetParent as HTMLElement | null;
  }
  return { left, top, width: element.offsetWidth, height: element.offsetHeight };
}
