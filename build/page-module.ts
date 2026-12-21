// Loads src/pages/language-page.ts through Vite, so its imports (TypeScript
// without extensions, Markdown with ?raw) resolve as they do in the app.

import { runnerImport, type ViteDevServer } from "vite";
import type * as LanguagePageModule from "../src/pages/language-page.ts";

export type LanguagePages = typeof LanguagePageModule;

const PAGE_MODULE = "/src/pages/language-page.ts";

/**
 * In dev, from the server's module graph, so edits to the copy show up on
 * the next request; in the build, from a one-off runner without the project's
 * config (which would load these plugins again).
 */
export async function loadLanguagePages(root: string, server?: ViteDevServer): Promise<LanguagePages> {
  if (server) return (await server.ssrLoadModule(PAGE_MODULE)) as LanguagePages;
  const { module } = await runnerImport<LanguagePages>(PAGE_MODULE, { root, configFile: false, logLevel: "silent" });
  return module;
}
