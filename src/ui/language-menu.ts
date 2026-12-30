// The language switch in the top row (spec §7): a native popover with a link
// to the page in each language. Following one also updates the choice the
// cover remembers.

import { isLanguage } from "../i18n/language";
import { saveLanguage } from "../i18n/saved-language";
import { mountMenuKeys } from "./menu-keys";
import { placeNextToButton } from "./popover-placement";

export function mountLanguageMenu(root: HTMLElement) {
  const button = root.querySelector<HTMLButtonElement>(".language-button") as HTMLButtonElement;
  const menu = root.querySelector<HTMLElement>(".language-menu") as HTMLElement;
  const links = [...menu.querySelectorAll<HTMLAnchorElement>("a")];

  mountMenuKeys(menu, links);

  menu.addEventListener("toggle", (event) => {
    const isOpen = (event as ToggleEvent).newState === "open";
    button.setAttribute("aria-expanded", String(isOpen));
    if (!isOpen) return;
    placeNextToButton(menu, button, "end");
    // The keys act on the focused item, so focus starts on the current language.
    links.find((link) => link.getAttribute("aria-current") === "page")?.focus();
  });
  addEventListener("resize", () => {
    if (menu.matches(":popover-open")) placeNextToButton(menu, button, "end");
  });

  for (const link of links) {
    link.addEventListener("click", (event) => {
      const language = link.dataset.language;
      if (isLanguage(language)) saveLanguage(language);
      // Already on this page: reloading it would stop the tuner.
      if (link.getAttribute("aria-current") === "page") event.preventDefault();
      menu.hidePopover();
    });
  }
}
