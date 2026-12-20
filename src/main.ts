import { pt } from "./i18n/pt";
import { createSimulatedSource } from "./pitch/simulated";
import { PermissionDeniedError, type PitchFrame } from "./pitch/types";
import { createDisplayModel, type DisplayState } from "./tuner/display";
import { presetById } from "./tuner/presets";
import { loadSettings, saveSettings } from "./tuner/settings";
import { mountControls } from "./ui/controls";
import { createTunerView, type TunerState } from "./ui/tuner-view";
import { drawWave } from "./ui/wave";

const text = pt;
const settings = loadSettings();
const currentPreset = () => presetById(settings.preset);

const hero = document.querySelector<HTMLElement>(".hero") as HTMLElement;
const announcer = document.querySelector<HTMLElement>("[data-announcer]") as HTMLElement;
const waveCanvas = hero.querySelector<HTMLCanvasElement>(".hero-wave") as HTMLCanvasElement;

// Phase 2 swaps this for the microphone source; nothing else changes.
const pitchSource = createSimulatedSource(() => ({
  strings: currentPreset().strings,
  a4Frequency: settings.a4Frequency,
}));
const displayModel = createDisplayModel(() => ({ preset: currentPreset(), a4Frequency: settings.a4Frequency }));
const view = createTunerView(hero, announcer, text);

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

// ------------------------------------------------------------ lifecycle
let state: TunerState = "idle";
let latestFrame: PitchFrame | null = null;
let latestDisplay: DisplayState | null = null;
let animationFrameId = 0;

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
  try {
    await pitchSource.start((frame) => {
      latestFrame = frame;
      latestDisplay = displayModel.update(frame);
    });
    hero.classList.add("tap-to-start");
    setState("active");
    animationFrameId = requestAnimationFrame(renderLoop);
  } catch (error) {
    if (!(error instanceof PermissionDeniedError)) console.error(error);
    setState("denied");
  }
}

function stop() {
  pitchSource.stop();
  if (state === "active") setState("idle");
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
