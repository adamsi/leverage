import { z } from "zod";
import type { ProfileId } from "@/engine/profiles";
import { CURRENCIES } from "./money";
import { CATEGORIES, type Category } from "./types";

/** The bootstrap questionnaire. Shared by the UI (rendering) and the server (validation).
 * Presets are stable ids (labels live in the i18n dictionary); answers store the id, or the raw text when typed. */
export const INDUSTRIES = [
  { id: "online_store", profile: "retail_ecommerce" },
  { id: "retail_shop", profile: "retail_ecommerce" },
  { id: "wholesale", profile: "retail_ecommerce" },
  { id: "restaurant", profile: "retail_ecommerce" },
  { id: "accounting", profile: "professional_services" },
  { id: "agency", profile: "professional_services" },
  { id: "clinic", profile: "professional_services" },
] as const satisfies readonly { id: string; profile: ProfileId }[];
export const BUSINESS_MODELS = ["online", "physical", "services", "b2b", "mix"] as const;
export const REVENUE_BANDS = ["under_50k", "50k_250k", "250k_1m", "over_1m"] as const;
export const CHANNELS = ["google_ads", "meta", "tiktok", "email", "marketplaces", "referrals", "local"] as const;
export const SYSTEMS = ["shopify", "square", "woocommerce", "quickbooks", "xero", "google_ads", "meta_ads", "spreadsheets"] as const;
export const CONCERNS = ["ads_not_paying", "cash_in_stock", "costs_creeping", "margins_shrinking", "profit_unknown"] as const;
export const START_OPTIONS = ["demo", "upload", "gmail"] as const;

/** Custom messages are error codes, translated by the action via `t.onboarding.errors`. */
const text = (max: number) => z.string().trim().max(max);

export const OnboardingSchema = z.object({
  businessName: text(80).min(1, "business_name_required"),
  industry: text(120).min(1, "industry_required"),
  businessModel: text(120).default(""),
  revenueBand: text(120).default(""),
  channels: z.array(text(80)).max(20).default([]),
  systems: z.array(text(80)).max(20).default([]),
  domains: z.array(z.enum(CATEGORIES as [Category, ...Category[]])).min(1).default([...CATEGORIES]),
  concern: text(300).default(""),
  currency: z.enum(CURRENCIES),
  start: z.enum(START_OPTIONS),
});
export type OnboardingAnswers = z.infer<typeof OnboardingSchema>;

/** The areas of data this business works with. A business from before the question existed has all of them. */
export function orgDomains(answers: Record<string, unknown>): Category[] {
  const picked = Array.isArray(answers.domains) ? CATEGORIES.filter((c) => (answers.domains as unknown[]).includes(c)) : [];
  return picked.length ? picked : CATEGORIES;
}

export function presetProfile(industry: string): ProfileId | null {
  return INDUSTRIES.find((i) => i.id === industry)?.profile ?? null;
}

/** Keyword fallback (English + Hebrew) for free-text industries when AI is unavailable. */
const RETAIL = /(store|shop|retail|e-?commerce|wholesale|product|restaurant|caf|food|bakery|boutique|brand|goods|apparel|fashion|חנות|חנויות|אונליין|מסחר|קמעונא|סיטונא|הפצה|מוצר|מסעד|קפה|מאפייה|אוכל|מזון|בוטיק|אופנה|ביגוד|תכשיט)/i;
const SERVICES = /(consult|agency|account|bookkeep|law|legal|clinic|therap|coach|design|marketing|service|studio|tutor|dental|health|ייעוץ|יועץ|משרד|רואה חשבון|רואת חשבון|ראיית חשבון|הנהלת חשבונות|הנה"ח|סוכנות|קליניקה|מרפאה|טיפול|מטפל|עורך דין|עורכת דין|עריכת דין|משפט|אימון|עיצוב|שיווק|שירות|סטודיו|שיעורים|רופא|שיניים|בריאות)/i;

export function keywordProfile(text: string): ProfileId {
  return RETAIL.test(text) ? "retail_ecommerce" : SERVICES.test(text) ? "professional_services" : "retail_ecommerce";
}
