// The app icons (spec §8), generated at build time from one SVG by
// vite-plugin-pwa: PNGs for the manifest (including a maskable one),
// apple-touch-icon, and favicon.ico. The icon is provisional; replacing
// public/favicon.svg replaces them all.

import { defineConfig, minimal2023Preset } from "@vite-pwa/assets-generator/config";

export default defineConfig({
  preset: minimal2023Preset,
  images: ["public/favicon.svg"],
});
