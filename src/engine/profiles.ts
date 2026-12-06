import type { AnalyzerId, Cents } from "@/domain/types";

/** Industry profiles are configuration, not code: thresholds, assumptions and labels. */
export interface IndustryProfile {
  id: ProfileId;
  label: string; // English, for AI context only; UI labels live in src/i18n
  analyzers: AnalyzerId[];
  paymentFeeRate: number;
  ad: {
    reallocationShare: number; // share of a losing channel's budget to cut
    maxScaleUp: number; // the receiving channel can absorb at most this multiple of its current spend
    efficiency: { low: number; base: number; high: number }; // share of today's return assumed on new spend
  };
  inventory: {
    targetCoverDays: number;
    holdingRateAnnual: number;
    markdownRate: number;
    stockoutDaysThreshold: number;
    stockoutRecovery: { low: number; base: number; high: number };
  };
  ops: {
    handlingCostPerOrder: Cents;
    smallOrderFee: Cents;
    volumeLoss: { low: number; base: number; high: number }; // low impact = high loss
    marginGapThreshold: number; // small vs regular margin gap (fraction) that triggers a finding
  };
  retention: {
    dropThreshold: number; // fall in repeat-customer share (fraction points) that triggers a finding
    winBack: { low: number; base: number; high: number }; // share of lost repeat orders won back
  };
  growth: { minGrowth: number; minShare: number }; // recent vs previous 3 months; category share of revenue
  returns: { ratio: number; minRate: number }; // category return rate vs the rest
  minMonthlyImpact: Cents;
}

export type ProfileId = "retail_ecommerce" | "professional_services";

export const PROFILES: Record<ProfileId, IndustryProfile> = {
  retail_ecommerce: {
    id: "retail_ecommerce",
    label: "Retail & e-commerce",
    analyzers: ["ad_spend", "inventory", "ops_cost", "retention", "growth", "returns"],
    paymentFeeRate: 0.029,
    ad: { reallocationShare: 0.5, maxScaleUp: 0.5, efficiency: { low: 0.3, base: 0.5, high: 0.7 } },
    inventory: {
      targetCoverDays: 45,
      holdingRateAnnual: 0.25,
      markdownRate: 0.3,
      stockoutDaysThreshold: 3,
      stockoutRecovery: { low: 0.4, base: 0.6, high: 0.8 },
    },
    ops: {
      handlingCostPerOrder: 250,
      smallOrderFee: 395,
      volumeLoss: { low: 0.3, base: 0.15, high: 0.05 },
      marginGapThreshold: 0.1,
    },
    retention: { dropThreshold: 0.03, winBack: { low: 0.3, base: 0.5, high: 0.7 } },
    growth: { minGrowth: 0.1, minShare: 0.1 },
    returns: { ratio: 1.5, minRate: 0.1 },
    minMonthlyImpact: 10_000,
  },
  professional_services: {
    id: "professional_services",
    label: "Professional services",
    analyzers: ["ad_spend", "ops_cost", "retention", "growth", "returns"],
    paymentFeeRate: 0.025,
    ad: { reallocationShare: 0.5, maxScaleUp: 0.5, efficiency: { low: 0.3, base: 0.5, high: 0.7 } },
    inventory: {
      targetCoverDays: 30,
      holdingRateAnnual: 0.2,
      markdownRate: 0.3,
      stockoutDaysThreshold: 3,
      stockoutRecovery: { low: 0.4, base: 0.6, high: 0.8 },
    },
    ops: {
      handlingCostPerOrder: 6_000,
      smallOrderFee: 7_500,
      volumeLoss: { low: 0.35, base: 0.2, high: 0.1 },
      marginGapThreshold: 0.1,
    },
    retention: { dropThreshold: 0.03, winBack: { low: 0.3, base: 0.5, high: 0.7 } },
    growth: { minGrowth: 0.1, minShare: 0.1 },
    returns: { ratio: 1.5, minRate: 0.1 },
    minMonthlyImpact: 10_000,
  },
};

export function getProfile(id: string): IndustryProfile {
  return PROFILES[id as ProfileId] ?? PROFILES.retail_ecommerce;
}
