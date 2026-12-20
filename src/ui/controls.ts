// Preset and A4 row (spec §3). Both open native popovers (light dismiss and
// Escape for free); JS only positions them and handles the menu keys.

import { noteFromMidiNumber } from "../dsp/notes";
import type { UiText } from "../i18n/pt";
import { PRESETS, type PresetId } from "../tuner/presets";
import { A4_STANDARD_FREQUENCY, clampA4Frequency } from "../tuner/settings";

/** Popovers keep this distance from the screen edges and from their button, in px. */
const POPOVER_SCREEN_MARGIN = 12;
const POPOVER_GAP_BELOW_BUTTON = 6;

export interface ControlsOptions {
  root: HTMLElement;
  text: UiText;
  getPreset(): PresetId;
  getA4Frequency(): number;
  onPresetChange(id: PresetId): void;
  onA4FrequencyChange(frequency: number): void;
}

export function mountControls(options: ControlsOptions): { sync(): void } {
  const { root, text } = options;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector) as T;
  const presetButton = find<HTMLButtonElement>(".preset-button");
  const presetMenu = find<HTMLElement>(".preset-menu");
  const a4Button = find<HTMLButtonElement>(".a4-button");
  const a4Panel = find<HTMLElement>(".a4-panel");

  // ---------------------------------------------------------- preset menu
  const menuOption = (id: PresetId, detail: string) =>
    `<button type="button" role="menuitemradio" data-preset="${id}" tabindex="-1"><span>${text.presets[id]}</span><small>${detail}</small></button>`;
  const stringLetters = (strings: readonly number[]) =>
    strings.map((midiNumber) => noteFromMidiNumber(midiNumber).letter).join(" ");
  const instrumentOptions = PRESETS.filter((preset) => preset.strings)
    .map((preset) => menuOption(preset.id, stringLetters(preset.strings ?? [])))
    .join("");
  presetMenu.innerHTML = `
    <div class="group label" role="presentation">${text.instruments}</div>
    ${instrumentOptions}
    <hr role="separator" />
    ${menuOption("chromatic", text.chromaticHint)}`;
  const menuItems = [...presetMenu.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]")];

  presetMenu.addEventListener("click", (event) => {
    const clickedOption = (event.target as Element).closest<HTMLElement>("[data-preset]");
    const presetId = clickedOption?.dataset.preset as PresetId | undefined;
    if (!presetId) return;
    options.onPresetChange(presetId);
    presetMenu.hidePopover();
    presetButton.focus();
  });

  presetMenu.addEventListener("keydown", (event) => {
    const focusedIndex = menuItems.indexOf(document.activeElement as HTMLButtonElement);
    const targetIndexByKey: Record<string, number> = {
      ArrowDown: focusedIndex + 1,
      ArrowUp: focusedIndex - 1,
      Home: 0,
      End: menuItems.length - 1,
    };
    const targetIndex = targetIndexByKey[event.key];
    if (targetIndex === undefined) return;
    event.preventDefault();
    // Wraps around at both ends.
    const wrappedIndex = (targetIndex + menuItems.length) % menuItems.length;
    menuItems[wrappedIndex]?.focus();
  });

  presetMenu.addEventListener("toggle", (event) => {
    const isOpen = (event as ToggleEvent).newState === "open";
    presetButton.setAttribute("aria-expanded", String(isOpen));
    if (!isOpen) return;
    placeBelow(presetMenu, presetButton, "start");
    const selectedItem = menuItems.find((item) => item.dataset.preset === options.getPreset());
    (selectedItem ?? menuItems[0])?.focus();
  });

  // ------------------------------------------------------------- A4 panel
  a4Panel.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button) return;
    const { step, a4 } = button.dataset;
    if (step) options.onA4FrequencyChange(clampA4Frequency(options.getA4Frequency() + Number(step)));
    if (a4) options.onA4FrequencyChange(clampA4Frequency(Number(a4)));
  });

  a4Panel.addEventListener("toggle", (event) => {
    const isOpen = (event as ToggleEvent).newState === "open";
    a4Button.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) placeBelow(a4Panel, a4Button, "end");
  });

  addEventListener("resize", () => {
    if (presetMenu.matches(":popover-open")) placeBelow(presetMenu, presetButton, "start");
    if (a4Panel.matches(":popover-open")) placeBelow(a4Panel, a4Button, "end");
  });

  // ----------------------------------------------------------------- sync
  function sync() {
    const presetId = options.getPreset();
    const a4Frequency = options.getA4Frequency();
    find(".preset-name").textContent = text.presets[presetId];
    for (const item of menuItems) item.setAttribute("aria-checked", String(item.dataset.preset === presetId));
    for (const element of root.querySelectorAll(".a4-value")) element.textContent = String(a4Frequency);
    a4Button.classList.toggle("custom", a4Frequency !== A4_STANDARD_FREQUENCY);
    a4Button.setAttribute("aria-label", text.a4ButtonLabel(a4Frequency));
    for (const shortcut of a4Panel.querySelectorAll<HTMLButtonElement>("[data-a4]")) {
      shortcut.setAttribute("aria-pressed", String(Number(shortcut.dataset.a4) === a4Frequency));
    }
  }

  sync();
  return { sync };
}

/** Places a fixed popover under its button, aligned to one edge and kept on screen. */
function placeBelow(popover: HTMLElement, button: HTMLElement, align: "start" | "end") {
  const buttonBox = button.getBoundingClientRect();
  const popoverWidth = popover.offsetWidth;
  const preferredLeft = align === "start" ? buttonBox.left : buttonBox.right - popoverWidth;
  const maxLeft = innerWidth - popoverWidth - POPOVER_SCREEN_MARGIN;
  const left = Math.max(POPOVER_SCREEN_MARGIN, Math.min(preferredLeft, maxLeft));
  popover.style.left = `${left}px`;
  popover.style.top = `${buttonBox.bottom + POPOVER_GAP_BELOW_BUTTON}px`;
}
