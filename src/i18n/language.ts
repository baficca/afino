// The site's languages (spec §7). Each one has its own page: /pt/ and /en/.

export const LANGUAGES = ["pt", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Each language's name, in the language itself. */
export const LANGUAGE_NAMES: Record<Language, string> = { pt: "Português", en: "English" };

/** The `lang` of each page, also used as its hreflang. */
export const HTML_LANG_BY_LANGUAGE: Record<Language, string> = { pt: "pt-BR", en: "en" };

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((language) => language === value);
}
