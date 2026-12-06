import type { Msg, Quantity } from "@/domain/types";
import { formatQuantity } from "@/domain/money";
import { ENGINE_TEXT, type EngineKey } from "@/engine/messages";
import type { Locale } from "./config";

/** Render a language-neutral engine message in the given locale. Unknown keys fall back to English, then the key. */
export function renderMsg(m: Msg, locale: Locale, currency: string): string {
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(m.params ?? {})) {
    params[k] =
      typeof v === "string" ? v
      : typeof v === "number" ? String(v)
      : "key" in v ? renderMsg(v as Msg, locale, currency)
      : formatQuantity(v as Quantity, currency, locale);
  }
  const fn = ENGINE_TEXT[locale][m.key as EngineKey] ?? ENGINE_TEXT.en[m.key as EngineKey];
  return fn ? fn(params) : m.key;
}
