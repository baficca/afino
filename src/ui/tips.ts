// Short explanations that open from a trigger: the "?" next to each chart's
// title, and the underlined terms in the "How it works" text. A tap (or
// Enter) toggles the explanation through the native popover, which also
// closes it on a tap outside or Escape. With a mouse, hovering opens it too,
// and clicking then keeps it open.

import { placeNextToButton } from "./popover-placement";

/** Time to move the mouse from the button into the explanation before it closes, in ms. */
const HOVER_CLOSE_DELAY_MS = 150;

/**
 * Wires each trigger (a button with `popovertarget`) to its explanation.
 * `scrollSource` is whatever scrolls the triggers: the explanations sit in a
 * fixed spot, so they close when it scrolls.
 */
export function mountTips(triggers: Iterable<HTMLElement>, scrollSource: EventTarget) {
  const tips: HTMLElement[] = [];

  for (const button of triggers) {
    const tip = document.getElementById(button.getAttribute("popovertarget") ?? "");
    if (!tip) continue;
    tips.push(tip);
    let openedByHover = false;
    /** What `setTimeout` returns: a number in the browser, an object with Node's types. */
    let closeTimer: ReturnType<typeof setTimeout> | undefined;

    const isOpen = () => tip.matches(":popover-open");
    const cancelClose = () => clearTimeout(closeTimer);
    const closeSoon = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !openedByHover) return;
      cancelClose();
      closeTimer = setTimeout(() => tip.hidePopover(), HOVER_CLOSE_DELAY_MS);
    };

    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      cancelClose();
      if (isOpen()) return;
      openedByHover = true;
      tip.showPopover();
    });
    button.addEventListener("pointerleave", closeSoon);
    tip.addEventListener("pointerenter", cancelClose);
    tip.addEventListener("pointerleave", closeSoon);

    // A click on an explanation the hover opened keeps it open, instead of toggling it closed.
    button.addEventListener("click", (event) => {
      if (!openedByHover || !isOpen()) return;
      event.preventDefault();
      openedByHover = false;
      cancelClose();
    });

    tip.addEventListener("toggle", (event) => {
      const isOpening = (event as ToggleEvent).newState === "open";
      button.toggleAttribute("data-open", isOpening);
      if (isOpening) placeNextToButton(tip, button, "start");
      else openedByHover = false;
    });
  }

  const closeAll = () => {
    for (const tip of tips) tip.hidePopover();
  };
  scrollSource.addEventListener("scroll", closeAll);
  addEventListener("resize", closeAll);
}
