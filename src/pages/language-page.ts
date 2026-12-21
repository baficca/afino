// Everything the build needs to know about the language pages, in one module
// that Vite loads itself (build/language-pages.ts): the config never imports
// src/ directly, so it stays a plain Node module.

import englishExplanation from "../../content/en/como-funciona.md?raw";
import portugueseExplanation from "../../content/pt/como-funciona.md?raw";
import { en } from "../i18n/en";
import { LANGUAGES, type Language } from "../i18n/language";
import { pageEn } from "../i18n/page-en";
import { type PageText, pagePt } from "../i18n/page-pt";
import { pt, type UiText } from "../i18n/pt";
import { parseExplanation } from "./explanation-content";
import { renderTunerPage } from "./tuner-page";

export { LANGUAGES };

const TEXT_BY_LANGUAGE: Record<Language, { page: PageText; ui: UiText; explanationMarkdown: string }> = {
  pt: { page: pagePt, ui: pt, explanationMarkdown: portugueseExplanation },
  en: { page: pageEn, ui: en, explanationMarkdown: englishExplanation },
};

/** The `lang` of each page, also used as its hreflang. */
export const HTML_LANG_BY_LANGUAGE: Record<Language, string> = { pt: pagePt.htmlLang, en: pageEn.htmlLang };

export function renderLanguagePage(language: Language): string {
  const { page, ui, explanationMarkdown } = TEXT_BY_LANGUAGE[language];
  return renderTunerPage({ page, ui, explanation: parseExplanation(explanationMarkdown) });
}
