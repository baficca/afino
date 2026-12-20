// Phase 1 pitch source: pretends someone is tuning. It plucks a string, turns
// the peg between plucks so the deviation shrinks (sometimes overshooting),
// and moves to the next string once it stayed in tune for a couple of plucks.
// It also synthesizes the sample window so the background wave has something
// to draw.
//
// Behavior can be forced with the `?sim=` query parameter:
//   auto     (default) simulated tuning session
//   silent   no sound at all, only room noise ("play a string")
//   denied   the microphone permission is refused
//   granted  permission already granted, so any tap starts
//   steady   holds one string at `&cents=` (default −12) and `&string=` (default 0)

import { CENTS_PER_OCTAVE, frequencyOfMidiNumber } from "../dsp/notes";
import { type MicPermission, PermissionDeniedError, type PitchFrame, type PitchSource } from "./types";

// ---------------------------------------------------------------- audio
const SAMPLE_RATE = 48000;
/** Samples per window sent with each frame. */
const WINDOW_SIZE = 2048;
/** Samples between frames, matching the real engine's reading interval (spec §11). */
const SAMPLES_BETWEEN_FRAMES = 1024;
const MS_BETWEEN_FRAMES = (SAMPLES_BETWEEN_FRAMES / SAMPLE_RATE) * 1000;
/** Amplitude of the background noise, kept below the volume gate. */
const NOISE_AMPLITUDE = 0.004;
/** Peak amplitude right after a pluck. */
const PLUCK_AMPLITUDE = 1;
const STEADY_AMPLITUDE = 0.8;
/** Relative strength of harmonics 1, 2, 3… Low nylon strings have a stronger 2nd harmonic. */
const LOW_STRING_HARMONICS = [0.5, 1, 0.45, 0.3, 0.18, 0.1];
const HIGH_STRING_HARMONICS = [1, 0.5, 0.3, 0.16, 0.08, 0.04];
const LOW_STRING_LIMIT_HZ = 200;

// ------------------------------------------------------------- plucking
/** How long a pluck rings, then the silence before the next one, in seconds. */
const PLUCK_DURATION = 2.6;
const SILENCE_BETWEEN_PLUCKS = 0.55;
const DELAY_BEFORE_FIRST_PLUCK = 0.3;
/** The sound reaches full volume this fast, then decays exponentially. */
const ATTACK_DURATION = 0.015;
const DECAY_TIME_CONSTANT = 1.1;
/** During the attack the pitch is unstable; this is how wild it gets, in cents. */
const ATTACK_PITCH_CHAOS = 80;
const ATTACK_CHAOS_DURATION = 0.05;
/** Small pitch wobble on every reading, in cents. */
const READING_JITTER = 0.7;
const STEADY_JITTER = 0.5;

// --------------------------------------------------------------- tuning
/** How far off a string starts, in cents (either direction). */
const INITIAL_DEVIATION_RANGE = [18, 42] as const;
const NEXT_STRING_DEVIATION_RANGE = [15, 45] as const;
/** The peg is turned gradually after each pluck; this is how long the pitch takes to glide. */
const PEG_TURN_DURATION = 1.1;
/** What's left of the deviation after a peg turn: usually 30%, sometimes overshooting the other way. */
const REMAINING_AFTER_TURN = 0.3;
const REMAINING_AFTER_OVERSHOOT = -0.35;
const OVERSHOOT_CHANCE = 0.25;
const PEG_TURN_IMPRECISION = 0.8;
/** A pluck ending within this many cents counts as in tune. */
const IN_TUNE_FOR_SIMULATION = 1.6;
/** In-tune plucks needed before moving on to the next string. */
const IN_TUNE_PLUCKS_TO_ADVANCE = 2;
/** Chromatic mode picks random notes between these MIDI numbers (E2 to E5). */
const CHROMATIC_RANGE = [40, 76] as const;
const FIRST_CHROMATIC_NOTE = 52; // E3

/** `steady` mode defaults: how far off, and which string. */
const STEADY_DEFAULT_CENTS = -12;
const STEADY_DEFAULT_STRING_INDEX = 0;
/** The simulator always "detects" with this confidence when there's a sound. */
const SIMULATED_CONFIDENCE = 0.9;

/** How long `start()` waits, imitating the permission prompt, in ms. */
const SIMULATED_PROMPT_DELAY = 250;
/** Longest gap between frames that counts as elapsed time, so a paused tab doesn't jump ahead. */
const MAX_TIME_STEP = 0.1;

type Mode = "auto" | "silent" | "denied" | "granted" | "steady";

export interface SimulationTargets {
  /** MIDI numbers of the preset strings, or null in chromatic mode. */
  strings: readonly number[] | null;
  a4Frequency: number;
}

interface SimulatedSound {
  frequency: number | null;
  amplitude: number;
  secondsSincePluck: number;
}

export function createSimulatedSource(getTargets: () => SimulationTargets): PitchSource {
  const params = new URLSearchParams(location.search);
  const mode = (params.get("sim") ?? "auto") as Mode;
  const steadyCents = Number(params.get("cents") ?? STEADY_DEFAULT_CENTS);
  const steadyStringIndex = Number(params.get("string") ?? STEADY_DEFAULT_STRING_INDEX);

  let permissionGranted = mode === "granted";
  let frameTimer: ReturnType<typeof setInterval> | undefined;
  const samples = new Float32Array(WINDOW_SIZE);
  /** Phase of the fundamental at the start of the window, so the wave is continuous between frames. */
  let wavePhase = 0;

  // Tuning session state
  let elapsedSeconds = 0;
  let pluckStartedAt = DELAY_BEFORE_FIRST_PLUCK;
  let stringIndex = 0;
  let chromaticMidiNumber = FIRST_CHROMATIC_NOTE;
  let deviationAtPluckStart = 0;
  let deviationAtPluckEnd = 0;
  let inTunePlucks = 0;
  let currentTargetsKey = "";

  function restartSession() {
    stringIndex = 0;
    deviationAtPluckEnd = deviationAtPluckStart = randomBetween(...INITIAL_DEVIATION_RANGE) * randomSign();
    pluckStartedAt = elapsedSeconds + DELAY_BEFORE_FIRST_PLUCK;
    inTunePlucks = 0;
  }

  function startNextPluck() {
    deviationAtPluckStart = deviationAtPluckEnd;
    if (Math.abs(deviationAtPluckEnd) < IN_TUNE_FOR_SIMULATION) inTunePlucks++;
    if (inTunePlucks >= IN_TUNE_PLUCKS_TO_ADVANCE) {
      inTunePlucks = 0;
      stringIndex++;
      chromaticMidiNumber = Math.round(randomBetween(...CHROMATIC_RANGE));
      deviationAtPluckEnd = deviationAtPluckStart = randomBetween(...NEXT_STRING_DEVIATION_RANGE) * randomSign();
    } else {
      const remaining = Math.random() < OVERSHOOT_CHANCE ? REMAINING_AFTER_OVERSHOOT : REMAINING_AFTER_TURN;
      deviationAtPluckEnd =
        deviationAtPluckEnd * remaining + randomBetween(-PEG_TURN_IMPRECISION, PEG_TURN_IMPRECISION);
    }
  }

  function advance(secondsElapsed: number, targets: SimulationTargets): SimulatedSound {
    const targetsKey = `${targets.strings?.join() ?? "chromatic"}@${targets.a4Frequency}`;
    if (targetsKey !== currentTargetsKey) {
      currentTargetsKey = targetsKey;
      restartSession();
    }
    elapsedSeconds += secondsElapsed;

    const targetMidiNumber = (index: number) =>
      targets.strings ? (targets.strings[index % targets.strings.length] as number) : chromaticMidiNumber;
    const detune = (frequency: number, cents: number) => frequency * 2 ** (cents / CENTS_PER_OCTAVE);

    if (mode === "silent") return { frequency: null, amplitude: 0, secondsSincePluck: 0 };
    if (mode === "steady") {
      const target = frequencyOfMidiNumber(targetMidiNumber(steadyStringIndex), targets.a4Frequency);
      const cents = steadyCents + randomBetween(-STEADY_JITTER, STEADY_JITTER);
      return { frequency: detune(target, cents), amplitude: STEADY_AMPLITUDE, secondsSincePluck: elapsedSeconds };
    }

    let secondsSincePluck = elapsedSeconds - pluckStartedAt;
    if (secondsSincePluck > PLUCK_DURATION + SILENCE_BETWEEN_PLUCKS) {
      startNextPluck();
      pluckStartedAt = elapsedSeconds;
      secondsSincePluck = 0;
    }
    const isSilent = secondsSincePluck < 0 || secondsSincePluck > PLUCK_DURATION;
    if (isSilent) return { frequency: null, amplitude: 0, secondsSincePluck: 0 };

    // The deviation glides from where the last pluck ended toward the new one.
    const turnProgress = Math.min(1, secondsSincePluck / PEG_TURN_DURATION);
    const easedProgress = easeOutCubic(turnProgress);
    const deviation = deviationAtPluckStart + (deviationAtPluckEnd - deviationAtPluckStart) * easedProgress;
    let cents = deviation + randomBetween(-READING_JITTER, READING_JITTER);
    if (secondsSincePluck < ATTACK_CHAOS_DURATION) cents += randomBetween(-ATTACK_PITCH_CHAOS, ATTACK_PITCH_CHAOS);

    const envelope =
      secondsSincePluck < ATTACK_DURATION
        ? secondsSincePluck / ATTACK_DURATION
        : Math.exp(-(secondsSincePluck - ATTACK_DURATION) / DECAY_TIME_CONSTANT);
    const target = frequencyOfMidiNumber(targetMidiNumber(stringIndex), targets.a4Frequency);
    return { frequency: detune(target, cents), amplitude: PLUCK_AMPLITUDE * envelope, secondsSincePluck };
  }

  /** Fills the sample window with a few harmonics plus noise; returns its RMS level. */
  function synthesize(frequency: number | null, amplitude: number): number {
    const harmonics = frequency && frequency < LOW_STRING_LIMIT_HZ ? LOW_STRING_HARMONICS : HIGH_STRING_HARMONICS;
    const harmonicsTotal = harmonics.reduce((sum, strength) => sum + strength, 0);
    const phasePerSample = frequency ? (2 * Math.PI * frequency) / SAMPLE_RATE : 0;
    let sumOfSquares = 0;
    for (let sampleIndex = 0; sampleIndex < WINDOW_SIZE; sampleIndex++) {
      let tone = 0;
      if (frequency) {
        const phase = wavePhase + phasePerSample * sampleIndex;
        harmonics.forEach((strength, index) => {
          const harmonicNumber = index + 1;
          tone += strength * Math.sin(harmonicNumber * phase);
        });
      }
      // Dividing by the total strength keeps the tone within ±1 before scaling.
      const normalizedTone = tone / harmonicsTotal;
      const noise = randomBetween(-NOISE_AMPLITUDE, NOISE_AMPLITUDE);
      const sample = normalizedTone * amplitude + noise;
      samples[sampleIndex] = sample;
      sumOfSquares += sample * sample;
    }
    wavePhase = (wavePhase + phasePerSample * SAMPLES_BETWEEN_FRAMES) % (2 * Math.PI);
    return Math.sqrt(sumOfSquares / WINDOW_SIZE);
  }

  return {
    async permission(): Promise<MicPermission> {
      return permissionGranted ? "granted" : "prompt";
    },

    async start(onFrame: (frame: PitchFrame) => void) {
      await new Promise((resolve) => setTimeout(resolve, SIMULATED_PROMPT_DELAY));
      if (mode === "denied") throw new PermissionDeniedError();
      permissionGranted = true;
      this.stop();
      let previousTime = performance.now();
      frameTimer = setInterval(() => {
        const now = performance.now();
        const secondsElapsed = Math.min(MAX_TIME_STEP, (now - previousTime) / 1000);
        previousTime = now;
        const sound = advance(secondsElapsed, getTargets());
        const level = synthesize(sound.frequency, sound.amplitude);
        onFrame({
          frequency: sound.frequency,
          level,
          confidence: sound.frequency ? SIMULATED_CONFIDENCE : 0,
          sinceOnset: sound.secondsSincePluck,
          samples,
          sampleRate: SAMPLE_RATE,
          time: now,
        });
      }, MS_BETWEEN_FRAMES);
    },

    stop() {
      clearInterval(frameTimer);
      frameTimer = undefined;
    },
  };
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/** Starts fast and slows down at the end, like a hand turning a peg. Maps 0–1 to 0–1. */
function easeOutCubic(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

function randomSign(): 1 | -1 {
  return Math.random() < 0.5 ? -1 : 1;
}
