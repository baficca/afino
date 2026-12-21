import type { FigureId } from "../figures";
import type { Illustration } from "../illustration";
import { dipsIllustration } from "./dips";
import { fftIllustration } from "./fft";
import { harmonicsIllustration } from "./harmonics";
import { parabolaIllustration } from "./parabola";
import { rulerIllustration } from "./ruler";
import { samplesIllustration } from "./samples";
import { slideIllustration } from "./slide";
import { stringIllustration } from "./string";

export const ILLUSTRATIONS: Record<FigureId, Illustration> = {
  string: stringIllustration,
  samples: samplesIllustration,
  harmonics: harmonicsIllustration,
  fft: fftIllustration,
  slide: slideIllustration,
  dips: dipsIllustration,
  parabola: parabolaIllustration,
  ruler: rulerIllustration,
};
