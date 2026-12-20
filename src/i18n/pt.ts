// UI copy that changes at runtime. Static copy lives in the HTML.
import type { PresetId } from "../tuner/presets";

export const pt = {
  locale: "pt-BR",
  presets: {
    guitar: "Violão / Guitarra",
    cavaquinho: "Cavaquinho",
    ukulele: "Ukulele",
    bass4: "Baixo 4",
    bass5: "Baixo 5",
    chromatic: "Cromático",
  } satisfies Record<PresetId, string>,
  instruments: "Instrumentos",
  a4ButtonLabel: (a4Frequency: number) => `Calibração do Lá (A4): ${a4Frequency} Hz`,
  chromaticHint: "qualquer instrumento",
  start: "Começar a afinar",
  retry: "Tentar de novo",
  noMic: "Sem microfone",
  playString: "toque uma corda",
  privacy: "O áudio é processado no seu dispositivo e nunca sai dele.",
  iosPermissionNote: "No iPhone e no iPad, o navegador pode pedir o microfone sempre que o app abrir.",
  deniedHelp: "Permita o microfone nas configurações do site (ícone ao lado do endereço) e tente de novo.",
  inTune: "afinado",
  stringLabel: (stringNumber: number) => `corda ${stringNumber}`,
  stringTuned: "afinada",
  /** Labels on the "See the algorithm" charts, with the same vocabulary as the explanation (spec §6). */
  charts: {
    notListening: "Comece a afinar para ver ao vivo",
    onePeriod: (milliseconds: string) => `1 período · ${milliseconds} ms`,
    shift: "deslocamento →",
    threshold: "limiar",
    dip: (frequency: string) => `vale → ${frequency} Hz`,
    /** The dip was picked near the string being followed, where a looser threshold applies. */
    followingString: (frequency: string) => `seguindo a corda → ${frequency} Hz`,
    noDip: "nenhum vale abaixo do limiar · sem nota",
    frequencyAxis: "frequência →",
    /** The naive FFT answer. */
    tallestPeak: (frequency: string) => `pico mais alto · ${frequency} Hz`,
    yinFrequency: (frequency: string) => `YIN · ${frequency} Hz`,
    noNote: "sem nota",
  },
};

export type UiText = typeof pt;
