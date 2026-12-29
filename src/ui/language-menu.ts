// The language switch in the top row (spec §7): a native popover with a link
// to the page in each language. Following one also updates the choice the
// cover remembers.

import { isLanguage } from "../i18n/language";
import { saveLanguage } from "../i18n/saved-language";
import { placeNextToButton } from "./popover-placement";

export function mountLanguageMenu(root: HTMLElement) {
  const button = root.querySelector<HTMLButtonElement>(".language-button") as HTMLButtonElement;
  const menu = root.querySelector<HTMLElement>(".language-menu") as HTMLElement;

  menu.addEventListener("toggle", (event) => {
    const isOpen = (event as ToggleEvent).newState === "open";
    button.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) placeNextToButton(menu, button, "end");
  });
  addEventListener("resize", () => {
    if (menu.matches(":popover-open")) placeNextToButton(menu, button, "end");
  });

  for (const link of menu.querySelectorAll<HTMLAnchorElement>("a")) {
    link.addEventListener("click", (event) => {
      const language = link.dataset.language;
      if (isLanguage(language)) saveLanguage(language);
      // Already on this page: reloading it would stop the tuner.
      if (link.getAttribute("aria-current") === "page") event.preventDefault();
      menu.hidePopover();
    });
  }
}
