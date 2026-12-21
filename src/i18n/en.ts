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
};
