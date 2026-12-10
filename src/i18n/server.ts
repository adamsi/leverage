import "server-only";
import { cookies, headers } from "next/headers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALE_HEADER, isLocale, type Locale } from "./config";
import { DICTIONARIES } from "./dictionaries";

/** Hebrew unless the visitor switched to English (cookie). The landing page is always English (header set by the proxy). */
export async function getLocale(): Promise<Locale> {
  const forced = (await headers()).get(LOCALE_HEADER);
  if (isLocale(forced)) return forced;
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(v) ? v : DEFAULT_LOCALE;
}

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: DICTIONARIES[locale] };
}
