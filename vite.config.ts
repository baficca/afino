import basicSsl from "@vitejs/plugin-basic-ssl";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  // `bun run dev:https` serves over HTTPS on the local network with a
  // self-signed certificate: phones only allow the microphone on secure origins.
  plugins: mode === "https" ? [basicSsl()] : [],
  build: {
    target: "es2022",
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
}));
