// The app icons (spec §8), generated at build time from one SVG by
// vite-plugin-pwa: PNGs for the manifest (including a maskable one) and
// apple-touch-icon. Replacing public/favicon.svg replaces them all, except
// public/favicon.ico, converted by hand with ImageMagick after a build (from
// the PNG, because ImageMagick's own SVG renderer drops the symbol's strokes):
//   magick dist/pwa-512x512.png -define icon:auto-resize=48,32,16 public/favicon.ico

import { defineConfig, minimal2023Preset } from "@vite-pwa/assets-generator/config";

/** The background of public/favicon.svg, so the padding around it doesn't show (the generator's default is white). */
const ICON_BACKGROUND = "rgb(21, 21, 21)";
/** Fraction of the icon left as padding: keeps the symbol inside the circle Android may crop a maskable icon to. */
const CROPPED_ICON_PADDING = 0.2;

const croppedIconOptions = {
  padding: CROPPED_ICON_PADDING,
  resizeOptions: { fit: "contain", background: ICON_BACKGROUND },
} as const;

export default defineConfig({
  preset: {
    // Shown as they are, so the background goes all the way to the edges.
    // No favicons: the generated favicon.ico would overwrite public/favicon.ico.
    transparent: { ...minimal2023Preset.transparent, favicons: [], padding: 0 },
    maskable: { ...minimal2023Preset.maskable, ...croppedIconOptions },
    apple: { ...minimal2023Preset.apple, ...croppedIconOptions },
  },
  images: ["public/favicon.svg"],
});
