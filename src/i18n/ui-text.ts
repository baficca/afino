import { en } from "./en";
import { HTML_LANG_BY_LANGUAGE, LANGUAGES, type Language } from "./language";
import { pt, type UiText } from "./pt";

const UI_TEXT_BY_LANGUAGE: Record<Language, UiText> = { pt, en };
const DEFAULT_LANGUAGE: Language = "pt";

/** The runtime copy for the page's language, found by its whole `<html lang>` ("pt-BR" → pt, "en" → en). */
export function uiTextForDocument(): UiText {
  const pageLanguage = LANGUAGES.find((language) => HTML_LANG_BY_LANGUAGE[language] === document.documentElement.lang);
  return UI_TEXT_BY_LANGUAGE[pageLanguage ?? DEFAULT_LANGUAGE];
}
