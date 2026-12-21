// The "See the algorithm" drawer (spec §5): closed on every load, a side
// sheet on desktop and a bottom sheet on mobile, with the YIN and "Compare
// with FFT" tabs. It doesn't block the tuner, which keeps running beside it.

import { ALGORITHM_TABS, type AlgorithmTab, isAlgorithmTab } from "../tuner/settings";

export interface AlgorithmDrawerOptions {
  drawer: HTMLElement;
  openButton: HTMLButtonElement;
  initialTab: AlgorithmTab;
  /** Called whenever the drawer opens, closes, or changes tab. */
  onChange(isOpen: boolean, tab: AlgorithmTab): void;
}

export interface AlgorithmDrawer {
  isOpen(): boolean;
  activeTab(): AlgorithmTab;
  /** Opens on `tab`, or on the current tab when none is given. */
  open(tab?: AlgorithmTab): void;
  close(): void;
}

export function createAlgorithmDrawer(options: AlgorithmDrawerOptions): AlgorithmDrawer {
  const { drawer, openButton } = options;
  const closeButton = drawer.querySelector<HTMLButtonElement>(".drawer-close") as HTMLButtonElement;
  const tabButtons = [...drawer.querySelectorAll<HTMLButtonElement>("[role=tab]")];
  const panels = [...drawer.querySelectorAll<HTMLElement>("[role=tabpanel]")];

  let isOpen = false;
  let activeTab = options.initialTab;

  function sync() {
    drawer.classList.toggle("open", isOpen);
    // Closed, the drawer stays in the page for its slide-out, but can't be focused or read.
    drawer.inert = !isOpen;
    openButton.setAttribute("aria-expanded", String(isOpen));
    for (const button of tabButtons) {
      const isActive = button.dataset.tab === activeTab;
      button.setAttribute("aria-selected", String(isActive));
      // Only the active tab is in the Tab order; the arrow keys move between tabs.
      button.tabIndex = isActive ? 0 : -1;
    }
    for (const panel of panels) panel.hidden = panel.dataset.tab !== activeTab;
    options.onChange(isOpen, activeTab);
  }

  function activeTabButton(): HTMLButtonElement | undefined {
    return tabButtons.find((button) => button.dataset.tab === activeTab);
  }

  function selectTab(tab: AlgorithmTab) {
    activeTab = tab;
    sync();
  }

  function open(tab?: AlgorithmTab) {
    if (tab) activeTab = tab;
    isOpen = true;
    sync();
    activeTabButton()?.focus();
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    sync();
    openButton.focus();
  }

  openButton.addEventListener("click", () => (isOpen ? close() : open()));
  closeButton.addEventListener("click", close);

  drawer.addEventListener("click", (event) => {
    const tab = (event.target as Element).closest<HTMLElement>("[role=tab]")?.dataset.tab;
    if (isAlgorithmTab(tab)) selectTab(tab);
  });

  drawer.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      // Escape closes an open explanation first (the popover handles that), not the drawer under it.
      if (!drawer.querySelector(":popover-open")) close();
      return;
    }
    // Arrow keys move between tabs, as in the ARIA tabs pattern, wrapping around.
    if (!(event.target as Element).matches("[role=tab]")) return;
    const stepByKey: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
    const step = stepByKey[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const currentIndex = ALGORITHM_TABS.indexOf(activeTab);
    const nextIndex = (currentIndex + step + ALGORITHM_TABS.length) % ALGORITHM_TABS.length;
    selectTab(ALGORITHM_TABS[nextIndex] as AlgorithmTab);
    activeTabButton()?.focus();
  });

  sync();
  return {
    isOpen: () => isOpen,
    activeTab: () => activeTab,
    open,
    close,
  };
}
