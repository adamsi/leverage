import { createHash } from "node:crypto";
import OpenAI from "openai";
import { z } from "zod";
import type { Finding, Narrative } from "@/domain/types";
import { formatQuantity } from "@/domain/money";
import type { Locale } from "@/i18n/config";
import { renderMsg } from "@/i18n/engine";
import { narrativePassesGuard } from "./guard";
import { templateNarrative } from "./templates";

export const PROMPT_VERSION = "narrate-v4";
export const MODEL = process.env.OPENAI_MODEL || "gpt-5.4-mini";

const NarrativeSchema = z.object({
  title: z.string().min(3).max(90),
  problem: z.string().min(10).max(400),
  rootCause: z.string().min(10).max(400),
  recommendedAction: z.string().min(10).max(400),
});

const JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "problem", "rootCause", "recommendedAction"],
  properties: {
    title: { type: "string" },
    problem: { type: "string" },
    rootCause: { type: "string" },
    recommendedAction: { type: "string" },
  },
};

export interface NarrationResult {
  narrative: Narrative;
  source: "ai" | "template";
}

export interface NarrationCache {
  get(hash: string): Promise<unknown | null>;
  set(hash: string, model: string, output: Narrative): Promise<void>;
}

export function findingHash(f: Finding, profileLabel: string, currency: string, locale: Locale = "en"): string {
  const payload = JSON.stringify({ v: PROMPT_VERSION, m: MODEL, a: f.analyzer, s: f.subject, facts: f.facts, profileLabel, currency, locale });
  return createHash("sha256").update(payload).digest("hex");
}

/**
 * AI writes the words; every number must come from the finding's facts. Falls back to the
 * template on no key, timeout, invalid output or any number the guard can't trace.
 */
export async function narrate(
  f: Finding,
  ctx: { profileLabel: string; currency: string; enabled: boolean; cache: NarrationCache; locale?: Locale },
): Promise<NarrationResult> {
  const locale = ctx.locale ?? "en";
  const fallback: NarrationResult = { narrative: templateNarrative(f, ctx.currency, locale), source: "template" };
  if (!ctx.enabled || !process.env.OPENAI_API_KEY) return fallback;

  const hash = findingHash(f, ctx.profileLabel, ctx.currency, locale);
  const cached = NarrativeSchema.safeParse(await ctx.cache.get(hash));
  if (cached.success && narrativePassesGuard(cached.data, f.facts)) return { narrative: cached.data, source: "ai" };

  try {
    const client = new OpenAI({ timeout: 15_000, maxRetries: 0 });
    const res = await client.chat.completions.create({
      model: MODEL,
      response_format: { type: "json_schema", json_schema: { name: "narrative", strict: true, schema: JSON_SCHEMA } },
      messages: [
        {
          role: "system",
          content:
            "You explain business opportunities (growth, customers, operations or money) to small-business owners in plain, friendly language. Keep it brief and easy to scan, no filler. " +
            "Rules: use ONLY numbers that appear in FACTS, formatted exactly as given (money in " + ctx.currency + "). " +
            "Never calculate, estimate or invent a number. If unsure, leave numbers out. " +
            (locale === "he" ? "Write everything in natural, fluent Hebrew (עברית) for an Israeli business owner. " : "Write in English. ") +
            "title: max 7 words, starts with a verb. problem: 1-2 short sentences (max 35 words). rootCause: 1-2 short sentences (max 35 words) on why it happens. recommendedAction: 1-2 short, concrete sentences (max 35 words).",
        },
        {
          role: "user",
          content: JSON.stringify({
            businessType: ctx.profileLabel,
            opportunity: f.analyzer,
            FACTS: Object.fromEntries(
              Object.entries(f.facts).map(([k, v]) => [
                k,
                typeof v === "string" ? v
                : "key" in v ? renderMsg(v, locale, ctx.currency)
                : { label: v.name, value: formatQuantity(v, ctx.currency, locale) },
              ]),
            ),
            assumptions: f.assumptions.map((a) => renderMsg(a, locale, ctx.currency)),
          }),
        },
      ],
    });
    const parsed = NarrativeSchema.safeParse(JSON.parse(res.choices[0]?.message?.content ?? "null"));
    if (!parsed.success || !narrativePassesGuard(parsed.data, f.facts)) return fallback;
    await ctx.cache.set(hash, MODEL, parsed.data);
    return { narrative: parsed.data, source: "ai" };
  } catch (err) {
    console.warn("[narrate] falling back to template:", (err as Error).message);
    return fallback;
  }
}
