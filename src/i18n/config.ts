export type Locale = "he" | "en";
export const LOCALES: Locale[] = ["he", "en"];
export const DEFAULT_LOCALE: Locale = "he";
export const LOCALE_COOKIE = "lang";
/** Set by the proxy on landing page requests, to show them in English whatever the cookie says. */
export const LOCALE_HEADER = "x-lv-locale";
export const dirOf = (l: Locale) => (l === "he" ? "rtl" : "ltr");
export const intlLocale = (l: Locale) => (l === "he" ? "he-IL" : "en-US");
export const isLocale = (v: unknown): v is Locale => v === "he" || v === "en";
