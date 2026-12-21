// Everything the build needs to know about the language pages, in one module
// that Vite loads itself (build/language-pages.ts): the config never imports
// src/ directly, so it stays a plain Node module.

import { en } from "../i18n/en";
import { LANGUAGES, type Language } from "../i18n/language";
import { pageEn } from "../i18n/page-en";
import { type PageText, pagePt } from "../i18n/page-pt";
import { pt, type UiText } from "../i18n/pt";
import { renderTunerPage } from "./tuner-page";

export { LANGUAGES };

const TEXT_BY_LANGUAGE: Record<Language, { page: PageText; ui: UiText }> = {
  pt: { page: pagePt, ui: pt },
  en: { page: pageEn, ui: en },
};

export function renderLanguagePage(language: Language): string {
  return renderTunerPage(TEXT_BY_LANGUAGE[language]);
}
