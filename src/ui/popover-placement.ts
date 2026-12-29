// Positions a fixed popover (in the top layer) next to the button that opens it.

/** Popovers keep this distance from the screen edges and from their button, in px. */
const POPOVER_SCREEN_MARGIN = 12;
const POPOVER_GAP_FROM_BUTTON = 6;
/** A popover opens downwards, scrolling if it has to, unless there is less room than this under its button, in px. */
const MIN_SPACE_BELOW = 160;

/**
 * Places a fixed popover under its button, aligned to one edge and kept on
 * screen. It scrolls when it's taller than the space there, and only opens
 * above a button that is almost at the bottom of the screen.
 */
export function placeNextToButton(popover: HTMLElement, button: HTMLElement, align: "start" | "end") {
  const buttonBox = button.getBoundingClientRect();
  const popoverWidth = popover.offsetWidth;
  const preferredLeft = align === "start" ? buttonBox.left : buttonBox.right - popoverWidth;
  const maxLeft = innerWidth - popoverWidth - POPOVER_SCREEN_MARGIN;
  const left = Math.max(POPOVER_SCREEN_MARGIN, Math.min(preferredLeft, maxLeft));

  // Measured without the limit a previous placement may have set.
  popover.style.maxHeight = "";
  const fullHeight = popover.offsetHeight;
  const spaceAbove = buttonBox.top - POPOVER_GAP_FROM_BUTTON - POPOVER_SCREEN_MARGIN;
  const spaceBelow = innerHeight - buttonBox.bottom - POPOVER_GAP_FROM_BUTTON - POPOVER_SCREEN_MARGIN;
  const opensAbove = fullHeight > spaceBelow && spaceBelow < MIN_SPACE_BELOW && spaceAbove > spaceBelow;
  const height = Math.min(fullHeight, opensAbove ? spaceAbove : spaceBelow);
  const top = opensAbove
    ? buttonBox.top - POPOVER_GAP_FROM_BUTTON - height
    : buttonBox.bottom + POPOVER_GAP_FROM_BUTTON;

  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;
  if (height < fullHeight) popover.style.maxHeight = `${height}px`;
}
