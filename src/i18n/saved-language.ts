// The language chosen on the cover or with the switch in the top row (spec §7). The cover's
// inline <head> script reads the same key to skip itself on later visits.

import { isLanguage, type Language } from "./language";

export const LANGUAGE_STORAGE_KEY = "afino:language";

export function saveLanguage(language: Language): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {}
}

/** The saved choice, or null on a first visit (or when storage is unavailable). */
export function savedLanguage(): Language | null {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(saved) ? saved : null;
  } catch {
    return null;
  }
}

/** The first of the browser's preferred languages that the site has, or English. */
export function browserLanguage(): Language {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const [primaryLanguage] = tag.toLowerCase().split("-");
    if (isLanguage(primaryLanguage)) return primaryLanguage;
  }
  return "en";
}
