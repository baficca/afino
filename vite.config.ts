import basicSsl from "@vitejs/plugin-basic-ssl";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";
import { languagePages } from "./build/language-pages.ts";

/** The manifest's colors, which can't follow the system theme: the dark palette, matching the icon (spec §9). */
const DARK_BACKGROUND = "rgb(21 21 21)";

export default defineConfig(({ mode }) => ({
  plugins: [
    languagePages(),
    // The PWA (spec §8): one manifest and one service worker at the root, for the cover and both languages.
    VitePWA({
      // Registered by src/pwa/service-worker.ts, only in the build.
      injectRegister: false,
      manifest: {
        id: "/",
        start_url: "/",
        scope: "/",
        name: "Afino",
        short_name: "Afino",
        description:
          "Afinador online e sem anúncios, para qualquer instrumento. Mostra, ao vivo, como encontra a nota. An ad-free online tuner for any instrument. Shows, live, how it finds the note.",
        display: "standalone",
        background_color: DARK_BACKGROUND,
        theme_color: DARK_BACKGROUND,
      },
      // Icons generated from public/favicon.svg (pwa-assets.config.ts), linked in every page's <head>.
      pwaAssets: {
        config: true,
        overrideManifestIcons: true,
        // Each page already sets a theme-color per color scheme.
        injectThemeColor: false,
      },
      workbox: {
        // Everything the app needs offline: the three pages, CSS, JS (the AudioWorklet module included), fonts, and icons.
        globPatterns: ["**/*.{html,js,css,woff2,otf,png,ico,svg}"],
        // Every page is precached under its own URL ("/pt/" → pt/index.html), so there's no fallback page.
        navigateFallback: null,
        // A new version installs in the background and takes over on the next launch, never mid-tuning.
        skipWaiting: false,
        clientsClaim: false,
        cleanupOutdatedCaches: true,
      },
    }),
    // `bun run dev:https` serves over HTTPS on the local network with a
    // self-signed certificate: phones only allow the microphone on secure origins.
    ...(mode === "https" ? [basicSsl()] : []),
  ],
  build: {
    target: "es2022",
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
}));
