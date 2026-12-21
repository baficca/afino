import { en } from "./en";
import { isLanguage, type Language } from "./language";
import { pt, type UiText } from "./pt";

const UI_TEXT_BY_LANGUAGE: Record<Language, UiText> = { pt, en };
const DEFAULT_LANGUAGE: Language = "pt";

/** The runtime copy for the page's language, read from `<html lang>` ("pt-BR" → pt, "en" → en). */
export function uiTextForDocument(): UiText {
  const [primaryLanguage] = document.documentElement.lang.split("-");
  return UI_TEXT_BY_LANGUAGE[isLanguage(primaryLanguage) ? primaryLanguage : DEFAULT_LANGUAGE];
}
