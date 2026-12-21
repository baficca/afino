import basicSsl from "@vitejs/plugin-basic-ssl";
import { defineConfig } from "vitest/config";
import { languagePages } from "./build/language-pages.ts";

export default defineConfig(({ mode }) => ({
  plugins: [
    languagePages(),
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
