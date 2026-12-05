import { z } from "zod";
import type { ProfileId } from "@/engine/profiles";
import { CURRENCIES } from "./money";

/** The bootstrap questionnaire. Shared by the UI (rendering) and the server (validation). */
export const INDUSTRIES: { label: string; profile: ProfileId }[] = [
  { label: "Online store", profile: "retail_ecommerce" },
  { label: "Retail shop", profile: "retail_ecommerce" },
  { label: "Wholesale / distribution", profile: "retail_ecommerce" },
  { label: "Restaurant or café", profile: "retail_ecommerce" },
  { label: "Accounting or bookkeeping", profile: "professional_services" },
  { label: "Agency or consulting", profile: "professional_services" },
  { label: "Health or wellness clinic", profile: "professional_services" },
];
export const BUSINESS_MODELS = ["Online", "Physical store", "Services", "B2B", "A mix"];
export const REVENUE_BANDS = ["Under $50k / month", "$50k–$250k / month", "$250k–$1M / month", "Over $1M / month"];
export const CHANNELS = ["Google Ads", "Meta (Facebook/Instagram)", "TikTok", "Email", "Marketplaces (Amazon, Etsy)", "Referrals", "Walk-in / local"];
export const SYSTEMS = ["Shopify", "Square", "WooCommerce", "QuickBooks", "Xero", "Google Ads", "Meta Ads", "Spreadsheets"];
export const CONCERNS = ["Ad spend isn't paying off", "Cash stuck in stock", "Costs keep creeping up", "Margins are shrinking", "I don't know where profit goes"];
export const START_OPTIONS = ["demo", "upload", "gmail"] as const;

const text = (max: number) => z.string().trim().max(max);

export const OnboardingSchema = z.object({
  businessName: text(80).min(1, "Please enter your business name"),
  industry: text(120).min(1, "Please pick or describe your industry"),
  businessModel: text(120).default(""),
  revenueBand: text(120).default(""),
  channels: z.array(text(80)).max(20).default([]),
  systems: z.array(text(80)).max(20).default([]),
  concern: text(300).default(""),
  currency: z.enum(CURRENCIES),
  start: z.enum(START_OPTIONS),
});
export type OnboardingAnswers = z.infer<typeof OnboardingSchema>;

export function presetProfile(industry: string): ProfileId | null {
  return INDUSTRIES.find((i) => i.label === industry)?.profile ?? null;
}

/** Keyword fallback for free-text industries when AI is unavailable. */
export function keywordProfile(text: string): ProfileId {
  return /(store|shop|retail|e-?commerce|wholesale|product|restaurant|caf|food|bakery|boutique|brand|goods|apparel|fashion)/i.test(text)
    ? "retail_ecommerce"
    : /(consult|agency|account|bookkeep|law|legal|clinic|therap|coach|design|marketing|service|studio|tutor|dental|health)/i.test(text)
      ? "professional_services"
      : "retail_ecommerce";
}
