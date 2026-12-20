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
};

export type UiText = typeof pt;
