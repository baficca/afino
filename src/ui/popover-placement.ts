// Positions a fixed popover (in the top layer) under the button that opens it.

/** Popovers keep this distance from the screen edges and from their button, in px. */
const POPOVER_SCREEN_MARGIN = 12;
const POPOVER_GAP_BELOW_BUTTON = 6;

/** Places a fixed popover under its button, aligned to one edge and kept on screen. */
export function placeBelow(popover: HTMLElement, button: HTMLElement, align: "start" | "end") {
  const buttonBox = button.getBoundingClientRect();
  const popoverWidth = popover.offsetWidth;
  const preferredLeft = align === "start" ? buttonBox.left : buttonBox.right - popoverWidth;
  const maxLeft = innerWidth - popoverWidth - POPOVER_SCREEN_MARGIN;
  const left = Math.max(POPOVER_SCREEN_MARGIN, Math.min(preferredLeft, maxLeft));
  popover.style.left = `${left}px`;
  popover.style.top = `${buttonBox.bottom + POPOVER_GAP_BELOW_BUTTON}px`;
}
