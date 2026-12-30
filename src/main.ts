import { playIllustrations } from "./explanation/illustration-player";
import { ILLUSTRATIONS } from "./explanation/illustrations";
import { uiTextForDocument } from "./i18n/ui-text";
import { createMicrophoneSource } from "./pitch/microphone";
import { PermissionDeniedError, type PitchFrame } from "./pitch/types";
import { mountInstallPrompt } from "./pwa/install-prompt";
import { registerServiceWorker } from "./pwa/service-worker";
import { createScreenWakeLock } from "./pwa/wake-lock";
import { createDisplayModel, type DisplayState } from "./tuner/display";
import { presetById } from "./tuner/presets";
import { isAlgorithmTab, loadSettings, saveSettings } from "./tuner/settings";
import { createAlgorithmDrawer } from "./ui/algorithm-drawer";
import { createAlgorithmView } from "./ui/algorithm-view";
import { mountControls } from "./ui/controls";
import { createDebugOverlay, isDebugEnabled } from "./ui/debug-overlay";
import { playEntrance } from "./ui/entrance";
import { createHeroBackground } from "./ui/hero-background";
import { mountLanguageMenu } from "./ui/language-menu";
import { mountSandButton } from "./ui/sand-button";
import { drawTeaser } from "./ui/teaser";
import { mountTips } from "./ui/tips";
import { createTunerView, type TunerState } from "./ui/tuner-view";

const text = uiTextForDocument();
const settings = loadSettings();
const currentPreset = () => presetById(settings.preset);

const hero = document.querySelector<HTMLElement>(".hero") as HTMLElement;
const announcer = document.querySelector<HTMLElement>("[data-announcer]") as HTMLElement;
const backgroundCanvas = hero.querySelector<HTMLCanvasElement>(".hero-background") as HTMLCanvasElement;
const teaserCanvas = hero.querySelector<HTMLCanvasElement>(".teaser") as HTMLCanvasElement;

const pitchSource = createMicrophoneSource();
const displayModel = createDisplayModel(() => ({ preset: currentPreset(), a4Frequency: settings.a4Frequency }));
const view = createTunerView(hero, announcer, text);
const debugOverlay = isDebugEnabled() ? createDebugOverlay() : null;
const screenWakeLock = createScreenWakeLock();
const installPrompt = mountInstallPrompt(hero, text);

const controls = mountControls({
  root: hero,
  text,
  getPreset: () => settings.preset,
  getA4Frequency: () => settings.a4Frequency,
  onPresetChange(presetId) {
    settings.preset = presetId;
    saveSettings(settings);
    displayModel.reset();
    view.setPreset(currentPreset());
    controls.sync();
  },
  onA4FrequencyChange(a4Frequency) {
    settings.a4Frequency = a4Frequency;
    saveSettings(settings);
    displayModel.reset();
    controls.sync();
  },
});
mountLanguageMenu(hero);
view.setPreset(currentPreset());
const heroBackground = createHeroBackground(hero, backgroundCanvas);
mountSandButton({
  button: hero.querySelector<HTMLButtonElement>(".sand-button") as HTMLButtonElement,
  isSandOn: settings.isSandOn,
  onChange(isSandOn) {
    settings.isSandOn = isSandOn;
    saveSettings(settings);
  },
  onShownChange: heroBackground.setSandShown,
});
// The strings are in, so the entrance can play them in too.
window.heroEntrance?.then((entrance) => playEntrance(hero, entrance));

// ------------------------------------------------------------ lifecycle
let state: TunerState = "idle";
let latestFrame: PitchFrame | null = null;
let latestDisplay: DisplayState | null = null;
let animationFrameId = 0;
/** Counts calls to start() and stop(), so a start that finishes after a stop is ignored. */
let startAttempt = 0;

const drawerElement = document.querySelector<HTMLElement>(".algorithm-drawer") as HTMLElement;
const renderAlgorithm = createAlgorithmView(drawerElement, text);
mountTips(drawerElement.querySelectorAll<HTMLElement>(".chart-info"), drawerElement);
mountTips(document.querySelectorAll<HTMLElement>(".glossary-term"), window);
playIllustrations(document, ILLUSTRATIONS, text);

/** While the tuner isn't listening, the render loop is stopped, so the empty charts are drawn here. */
function renderIdleAlgorithm() {
  if (state !== "active" && algorithmDrawer.isOpen()) renderAlgorithm(null, algorithmDrawer.activeTab());
}

const algorithmDrawer = createAlgorithmDrawer({
  drawer: drawerElement,
  openButton: hero.querySelector<HTMLButtonElement>(".algorithm-button") as HTMLButtonElement,
  initialTab: settings.algorithmTab,
  onChange(isOpen, tab) {
    if (tab !== settings.algorithmTab) {
      settings.algorithmTab = tab;
      saveSettings(settings);
    }
    // The engine only computes and copies what the visible tab draws.
    pitchSource.requestAnalysis({ yin: isOpen && tab === "yin", spectrum: isOpen && tab === "fft" });
    // The drawer's panel is laid out now that it's visible.
    if (isOpen && state !== "active") renderAlgorithm(null, tab);
  },
});
addEventListener("resize", renderIdleAlgorithm);

// The explanation's "see it live ↑" links open the drawer on their tab and go back up to the tuner.
for (const link of document.querySelectorAll<HTMLElement>("[data-open-drawer]")) {
  link.addEventListener("click", () => {
    const tab = link.dataset.openDrawer;
    if (!isAlgorithmTab(tab)) return;
    algorithmDrawer.open(tab);
    scrollTo({ top: 0 });
  });
}

function setState(nextState: TunerState) {
  state = nextState;
  view.setState(nextState);
  installPrompt.setTuning(nextState === "active");
  if (nextState === "active") {
    screenWakeLock.hold();
    return;
  }
  screenWakeLock.release();
  cancelAnimationFrame(animationFrameId);
  animationFrameId = 0;
  latestFrame = null;
  latestDisplay = null;
  heroBackground.stop();
  drawTeaser(teaserCanvas, null, 0);
  renderIdleAlgorithm();
}

async function start() {
  if (state === "starting" || state === "active") return;
  setState("starting");
  const attempt = ++startAttempt;
  try {
    await pitchSource.start((frame) => {
      latestFrame = frame;
      latestDisplay = displayModel.update(frame);
      heroBackground.update(frame, latestDisplay);
      debugOverlay?.update(frame, settings.a4Frequency, pitchSource.inputProcessing());
    });
    // Stopped (tab hidden) while the microphone was still starting.
    if (attempt !== startAttempt) return;
    hero.classList.add("tap-to-start");
    view.setMicrophoneAllowed();
    setState("active");
    animationFrameId = requestAnimationFrame(renderLoop);
  } catch (error) {
    if (attempt !== startAttempt) return;
    if (!(error instanceof PermissionDeniedError)) console.error(error);
    setState("denied");
  }
}

function stop() {
  startAttempt++;
  pitchSource.stop();
  if (state === "active" || state === "starting") setState("idle");
}

/** Frames arrive at the audio rate; the screen is drawn at the display's refresh rate. */
function renderLoop(now: number) {
  if (latestDisplay) view.render(latestDisplay, now);
  const samples = latestFrame?.samples ?? null;
  const sampleRate = latestFrame?.sampleRate ?? 0;
  // With the drawer closed, only the teaser is drawn here; the background runs its own loop.
  if (algorithmDrawer.isOpen()) renderAlgorithm(latestFrame, algorithmDrawer.activeTab());
  else drawTeaser(teaserCanvas, samples, sampleRate);
  animationFrameId = requestAnimationFrame(renderLoop);
}

for (const button of hero.querySelectorAll(".start-button")) button.addEventListener("click", start);

// With permission already granted, any tap on the tuner area starts it.
hero.addEventListener("click", (event) => {
  if (state !== "idle" || !hero.classList.contains("tap-to-start")) return;
  if ((event.target as Element).closest("button, a, [popover]")) return;
  start();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});

// The still teaser is drawn once, so it's redrawn in the new colors when the theme changes.
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (state !== "active") drawTeaser(teaserCanvas, null, 0);
  renderIdleAlgorithm();
});

registerServiceWorker();
setState("idle");
pitchSource.permission().then((permission) => {
  if (permission === "granted") {
    hero.classList.add("tap-to-start");
    view.setMicrophoneAllowed();
  }
  if (permission === "denied" && state === "idle") setState("denied");
});
