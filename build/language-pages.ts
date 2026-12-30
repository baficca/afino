// Serves and builds one tuner page per language (/pt/ and /en/) without
// generated files on disk: in dev, a middleware renders them on request; in
// the build, they're virtual HTML entries that Vite bundles like any
// index.html. It also adds the canonical and hreflang links to every
// page, the cover included, with absolute URLs from SITE_URL, which is set in
// the environment at build time (e.g. SITE_URL=https://example.com). See
// docs/architecture.md.

import { resolve } from "node:path";
import { type HtmlTagDescriptor, loadEnv, type Plugin, type ViteDevServer } from "vite";
import { type LanguagePages, loadLanguagePages } from "./page-module.ts";

type Language = LanguagePages["LANGUAGES"][number];

const COVER_PATH = "/";

function linkTag(attributes: Record<string, string>): HtmlTagDescriptor {
  return { tag: "link", attrs: attributes, injectTo: "head" };
}

/** The path of a request without its query: "/pt/?debug" → "/pt/". The base only makes the relative URL parseable. */
function pathnameOf(requestUrl: string): string {
  return new URL(requestUrl, "http://localhost").pathname;
}

/** "/pt/index.html" → "/pt/", "/index.html" → "/", "/pt/?debug" → "/pt/". */
function pagePathOf(htmlUrl: string): string {
  return pathnameOf(htmlUrl).replace(/index\.html$/, "");
}

export function languagePages(): Plugin {
  let root = process.cwd();
  let siteUrl = "";
  /** Loaded once for the build; in dev, every request loads the current version instead. */
  let buildPages: LanguagePages | null = null;
  let devServer: ViteDevServer | undefined;

  const currentPages = async () => (devServer ? loadLanguagePages(root, devServer) : (buildPages as LanguagePages));

  /** Where each page would live on disk, which is also its build entry: <root>/pt/index.html. */
  const pagePath = (language: Language) => resolve(root, language, "index.html");
  const languageOfPagePath = (path: string) => buildPages?.LANGUAGES.find((language) => pagePath(language) === path);

  return {
    name: "afino:language-pages",
    // Before Vite's resolver, which would look for the page files on disk.
    enforce: "pre",

    async config(config, { mode, command }) {
      root = resolve(config.root ?? process.cwd());
      // An empty prefix reads every variable, not only the VITE_ ones exposed to the browser.
      siteUrl = (loadEnv(mode, root, "").SITE_URL ?? "").replace(/\/+$/, "");
      if (command !== "build") return;
      if (!siteUrl) {
        throw new Error("Set SITE_URL to the site's address, e.g. SITE_URL=https://example.com bun run build");
      }
      buildPages = await loadLanguagePages(root);
      const pageEntries = Object.fromEntries(buildPages.LANGUAGES.map((language) => [language, pagePath(language)]));
      return { build: { rollupOptions: { input: { cover: resolve(root, "index.html"), ...pageEntries } } } };
    },

    resolveId(id) {
      const absoluteId = id.startsWith(root) ? id : resolve(root, id.replace(/^\//, ""));
      return languageOfPagePath(absoluteId) ? absoluteId : null;
    },

    load(id) {
      const language = languageOfPagePath(id);
      return language && buildPages ? buildPages.renderLanguagePage(language) : null;
    },

    configureServer(server) {
      devServer = server;
      server.middlewares.use(async (request, response, next) => {
        // "/pt", "/pt/", and "/pt/index.html" (with any query) all mean the Portuguese page.
        const pathname = pathnameOf(request.url ?? "/");
        // The language may have a hyphen, as in "/pt-br/".
        const match = /^\/([a-zA-Z-]+)(\/(index\.html)?)?$/.exec(pathname);
        if (!request.url || !match) return next();
        try {
          const pages = await currentPages();
          const language = pages.LANGUAGES.find((candidate) => candidate === match?.[1]);
          if (!language) return next();
          if (match[2] === undefined) {
            response.writeHead(301, { Location: `/${language}/` }).end();
            return;
          }
          const html = await server.transformIndexHtml(request.url, pages.renderLanguagePage(language));
          // Two statements: over HTTP/2, which HTTPS uses, setHeader returns nothing to chain on.
          response.setHeader("Content-Type", "text/html; charset=utf-8");
          response.end(html);
        } catch (error) {
          next(error);
        }
      });
      // The pages are rendered on the server, so the browser isn't told when their copy changes.
      server.watcher.on("change", (path) => {
        const isPageDependency = server.environments.ssr.moduleGraph.getModulesByFile(path)?.size;
        if (isPageDependency) server.ws.send({ type: "full-reload" });
      });
    },

    async transformIndexHtml(_html, context) {
      // In dev without SITE_URL there's no address to point to, and nothing needs it.
      if (!siteUrl) return [];
      const pages = await currentPages();
      const absoluteUrl = (path: string) => `${siteUrl}${path}`;
      const alternates = pages.LANGUAGES.map((language) =>
        linkTag({
          rel: "alternate",
          hreflang: pages.HTML_LANG_BY_LANGUAGE[language],
          href: absoluteUrl(`/${language}/`),
        }),
      );
      // The cover picks a language for visitors whose language isn't listed.
      const defaultAlternate = linkTag({ rel: "alternate", hreflang: "x-default", href: absoluteUrl(COVER_PATH) });
      const canonical = linkTag({ rel: "canonical", href: absoluteUrl(pagePathOf(context.path)) });
      return [canonical, ...alternates, defaultAlternate];
    },
  };
}
