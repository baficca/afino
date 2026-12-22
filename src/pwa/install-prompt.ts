// Offers to install the app (spec §8), at the bottom of the hero:
// - where the browser can install from the page (Chrome, Edge), a subtle
//   button, shown whenever the browser makes the offer;
// - on phones without that (iOS, Firefox), the two steps to add it to the
//   home screen, only after about a minute of tuning in total.
// Neither shows once the app is installed or after the visitor turns it down.

import type { UiText } from "../i18n/pt";
import { isIos } from "../ui/platform";
import { createTuningTime, localTuningTimeStore } from "./tuning-time";

/** Chrome's install offer. Not in TypeScript's DOM types, since it isn't a standard. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Tuning time, added up across visits, before the home screen steps show. */
const TUNING_TIME_BEFORE_HINT_MS = 60_000;
const DISMISSED_STORAGE_KEY = "afino:install-dismissed";

export interface InstallPrompt {
  /** Called when the tuner starts or stops listening; the home screen steps count that time. */
  setTuning(isTuning: boolean): void;
}

export function mountInstallPrompt(root: HTMLElement, text: UiText): InstallPrompt {
  const installButton = root.querySelector<HTMLButtonElement>(".install-button") as HTMLButtonElement;
  const installHint = root.querySelector<HTMLElement>(".install-hint") as HTMLElement;
  const tuningTime = createTuningTime(localTuningTimeStore);
  /** What `setTimeout` returns: a number in the browser, an object with Node's types. */
  let hintTimer: ReturnType<typeof setTimeout> | undefined;
  let isTuningNow = false;
  let installOffer: BeforeInstallPromptEvent | null = null;

  const isTurnedOff = () => isInstalled() || wasDismissed();

  function hideAll() {
    installButton.hidden = true;
    installHint.hidden = true;
    clearTimeout(hintTimer);
  }

  function dismiss() {
    saveDismissed();
    hideAll();
  }

  // ------------------------------------------------- browsers that offer it
  addEventListener("beforeinstallprompt", (event) => {
    // The browser's own banner is replaced by the button.
    event.preventDefault();
    installOffer = event as BeforeInstallPromptEvent;
    installButton.hidden = isTurnedOff();
  });

  installButton.addEventListener("click", async () => {
    const offer = installOffer;
    if (!offer) return;
    // Each offer can only be shown once.
    installOffer = null;
    installButton.hidden = true;
    await offer.prompt();
    const { outcome } = await offer.userChoice;
    if (outcome === "dismissed") saveDismissed();
  });

  addEventListener("appinstalled", hideAll);

  // ---------------------------------------- phones that need the two steps
  const homeScreenSteps = homeScreenStepsFor(text);
  if (homeScreenSteps) renderHint(installHint, text, homeScreenSteps, dismiss);

  function showHintWhenDue() {
    clearTimeout(hintTimer);
    if (!homeScreenSteps || isTurnedOff()) return;
    const remainingMilliseconds = TUNING_TIME_BEFORE_HINT_MS - tuningTime.totalMilliseconds(performance.now());
    if (remainingMilliseconds <= 0) installHint.hidden = false;
    else if (isTuningNow) hintTimer = setTimeout(showHintWhenDue, remainingMilliseconds);
  }

  // Someone who already tuned for a minute on an earlier visit sees the steps right away.
  showHintWhenDue();

  return {
    setTuning(isTuning) {
      isTuningNow = isTuning;
      if (isTuning) tuningTime.start(performance.now());
      else tuningTime.stop(performance.now());
      showHintWhenDue();
    },
  };
}

/** The two steps for this device, or null where the button (or nothing) applies instead. */
function homeScreenStepsFor(text: UiText): readonly string[] | null {
  if (isIos()) return text.install.iosSteps;
  const browserOffersInstall = "BeforeInstallPromptEvent" in window;
  // Desktop browsers without the offer mostly can't install a web app at all.
  const isPhoneOrTablet = matchMedia("(pointer: coarse)").matches;
  return !browserOffersInstall && isPhoneOrTablet ? text.install.browserMenuSteps : null;
}

/** "Install the app: 1 tap Share  2 Add to Home Screen  ✕" */
function renderHint(hint: HTMLElement, text: UiText, steps: readonly string[], onDismiss: () => void) {
  const title = document.createElement("span");
  title.textContent = text.install.hintTitle;
  const stepList = document.createElement("ol");
  stepList.replaceChildren(
    ...steps.map((step) => {
      const item = document.createElement("li");
      item.textContent = step;
      return item;
    }),
  );
  const dismissButton = document.createElement("button");
  dismissButton.type = "button";
  dismissButton.className = "install-dismiss";
  dismissButton.textContent = "✕";
  dismissButton.setAttribute("aria-label", text.install.dismiss);
  dismissButton.addEventListener("click", onDismiss);
  hint.replaceChildren(title, stepList, dismissButton);
}

/** Running as the installed app: Chrome and Edge report the display mode, iOS has its own flag. */
function isInstalled(): boolean {
  const iosNavigator = navigator as Navigator & { standalone?: boolean };
  return matchMedia("(display-mode: standalone)").matches || iosNavigator.standalone === true;
}

function wasDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function saveDismissed(): void {
  try {
    localStorage.setItem(DISMISSED_STORAGE_KEY, "1");
  } catch {}
}
