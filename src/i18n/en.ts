// English UI copy that changes at runtime, matching pt.ts key for key.
import type { UiText } from "./pt";

export const en: UiText = {
  language: "en",
  locale: "en",
  presets: {
    guitar: "Guitar",
    cavaquinho: "Cavaquinho",
    ukulele: "Ukulele",
    bass4: "Bass 4",
    bass5: "Bass 5",
    chromatic: "Chromatic",
  },
  instruments: "Instruments",
  a4ButtonLabel: (a4Frequency: number) => `A4 calibration: ${a4Frequency} Hz`,
  chromaticHint: "any instrument",
  start: "Start tuning",
  retry: "Try again",
  noMic: "No microphone",
  playString: "play a string",
  privacy: "Audio is processed on your device and never leaves it.",
  iosPermissionNote: "iPhone and iPad may ask for the microphone every time the app opens.",
  deniedHelp: "Allow the microphone in the site settings (the icon next to the address) and try again.",
  install: {
    button: "Install the app",
    hintTitle: "Install the app:",
    iosSteps: ["in Safari, tap Share", "Add to Home Screen"],
    browserMenuSteps: ["open the browser menu", "Add to Home screen"],
    dismiss: "Dismiss",
  },
  inTune: "in tune",
  /** How a note is announced to screen readers: by its letter in English. */
  spokenNote: (letter: string, _solfege: string, octave: number) => `${letter.replace("♯", " sharp")} ${octave}`,
  stringLabel: (stringNumber: number) => `string ${stringNumber}`,
  stringTuned: "tuned",
  charts: {
    notListening: "Start tuning to see it live",
    onePeriod: (milliseconds: string) => `1 period · ${milliseconds} ms`,
    shift: "shift →",
    threshold: "threshold",
    dip: (frequency: string) => `dip → ${frequency} Hz`,
    followingString: (frequency: string) => `following the string → ${frequency} Hz`,
    noDip: "no dip below the threshold · no note",
    frequencyAxis: "frequency →",
    tallestPeak: (frequency: string) => `tallest peak · ${frequency} Hz`,
    yinFrequency: (frequency: string) => `YIN · ${frequency} Hz`,
    noNote: "no note",
  },
  illustrations: {
    time: "time →",
    oneCycle: "1 cycle",
    eachDotIsAMeasurement: "each dot = one measurement",
    onlyTheseDots: "the tuner only sees these dots",
    fundamental: (frequency: string) => `fundamental · ${frequency} Hz`,
    harmonic: (harmonicNumber: number, frequency: string) =>
      `${englishOrdinal(harmonicNumber)} harmonic · ${frequency} Hz`,
    realSound: "= the string's real sound",
    tallestPeakIsWrong: (frequency: string) => `tallest peak: ${frequency} Hz ✗`,
    playedNote: (frequency: string) => `note played: ${frequency} Hz`,
    shiftOf: (milliseconds: string) => `shift: ${milliseconds} ms`,
    linedUp: "lined up: the wave repeated",
    shadedIsDifference: "the shaded area is the difference",
    firstDip: "1st dip → the note",
    secondDip: "2nd dip · ignored",
    measurementsNearDip: "measurements near the dip",
    lowestMeasurement: "the lowest one",
    andItsNeighbors: "and its two neighbors",
    trueBottom: "true bottom · between two measurements",
    frequencyToNote: (frequency: string, note: string, cents: string) => `${frequency} Hz → ${note} · ${cents} cents`,
  },
};

/** "1st", "2nd", "3rd", "4th"… (11th–13th take "th"). */
function englishOrdinal(number: number): string {
  const SUFFIX_BY_LAST_DIGIT: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };
  const lastTwoDigits = number % 100;
  const isTeen = lastTwoDigits >= 11 && lastTwoDigits <= 13;
  const suffix = isTeen ? "th" : (SUFFIX_BY_LAST_DIGIT[number % 10] ?? "th");
  return `${number}${suffix}`;
}
