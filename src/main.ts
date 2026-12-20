import { pt } from "./i18n/pt";
import { createMicrophoneSource } from "./pitch/microphone";
import { PermissionDeniedError, type PitchFrame } from "./pitch/types";
import { createDisplayModel, type DisplayState } from "./tuner/display";
import { presetById } from "./tuner/presets";
import { loadSettings, saveSettings } from "./tuner/settings";
import { createAlgorithmDrawer } from "./ui/algorithm-drawer";
import { mountControls } from "./ui/controls";
import { createDebugOverlay, isDebugEnabled } from "./ui/debug-overlay";
import { createTunerView, type TunerState } from "./ui/tuner-view";
import { drawWave } from "./ui/wave";

const text = pt;
const settings = loadSettings();
const currentPreset = () => presetById(settings.preset);

const hero = document.querySelector<HTMLElement>(".hero") as HTMLElement;
const announcer = document.querySelector<HTMLElement>("[data-announcer]") as HTMLElement;
const waveCanvas = hero.querySelector<HTMLCanvasElement>(".hero-wave") as HTMLCanvasElement;

const pitchSource = createMicrophoneSource();
const displayModel = createDisplayModel(() => ({ preset: currentPreset(), a4Frequency: settings.a4Frequency }));
const view = createTunerView(hero, announcer, text);
const debugOverlay = isDebugEnabled() ? createDebugOverlay() : null;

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
view.setPreset(currentPreset());

createAlgorithmDrawer({
  drawer: document.querySelector<HTMLElement>(".algorithm-drawer") as HTMLElement,
  openButton: hero.querySelector<HTMLButtonElement>(".algorithm-button") as HTMLButtonElement,
  initialTab: settings.algorithmTab,
  onChange(isOpen, tab) {
    if (tab !== settings.algorithmTab) {
      settings.algorithmTab = tab;
      saveSettings(settings);
    }
    // The engine only computes and copies what the visible tab draws.
    pitchSource.requestAnalysis({ yin: isOpen && tab === "yin", spectrum: isOpen && tab === "fft" });
  },
});

// ------------------------------------------------------------ lifecycle
let state: TunerState = "idle";
let latestFrame: PitchFrame | null = null;
let latestDisplay: DisplayState | null = null;
let animationFrameId = 0;
/** Counts calls to start() and stop(), so a start that finishes after a stop is ignored. */
let startAttempt = 0;

function setState(nextState: TunerState) {
  state = nextState;
  view.setState(nextState);
  if (nextState !== "active") {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = 0;
    latestFrame = null;
    latestDisplay = null;
    drawWave(waveCanvas, null, 0);
  }
}

async function start() {
  if (state === "starting" || state === "active") return;
  setState("starting");
  const attempt = ++startAttempt;
  try {
    await pitchSource.start((frame) => {
      latestFrame = frame;
      latestDisplay = displayModel.update(frame);
      debugOverlay?.update(frame, settings.a4Frequency, pitchSource.inputProcessing());
    });
    // Stopped (tab hidden) while the microphone was still starting.
    if (attempt !== startAttempt) return;
    hero.classList.add("tap-to-start");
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
  drawWave(waveCanvas, latestFrame?.samples ?? null, latestFrame?.sampleRate ?? 0);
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

setState("idle");
pitchSource.permission().then((permission) => {
  if (permission === "granted") hero.classList.add("tap-to-start");
  if (permission === "denied" && state === "idle") setState("denied");
});
