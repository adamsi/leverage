import type { Datasets, FinanceFact, InventoryFact, MarketingFact, SalesFact } from "@/domain/types";
import type { ProfileId } from "@/engine/profiles";

/**
 * Deterministic demo data. The same (profile, seed, endMonth) always gives the same rows.
 * It embeds realistic patterns the analyzers should find by their rules:
 *  - one paid channel with a good-looking ROAS but heavy returns and discounts (loses money),
 *  - overstock in slow categories and stockouts on a few best sellers (retail only),
 *  - small orders that cost more to serve than they earn,
 *  - fewer orders from returning customers in the last 3 months,
 *  - one fast-growing category, and (retail) one category with about twice the returns.
 */

function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface ChannelCfg {
  name: string;
  orderShare: number;
  spend: number; // monthly ad spend in cents (0 = unpaid)
  discountRate: number;
  returnRate: number;
}

export interface Preset {
  monthlyOrders: number;
  smallShare: number;
  smallAvg: number; // cents
  regularAvg: number;
  cogsRate: number;
  shippingPerOrder: number;
  categories: string[];
  channels: ChannelCfg[];
  overheads: { category: string; amount: number }[];
  paymentFeeRate: number;
  /** Stock rows: two overstocked categories and one that keeps running out. null = no stock (services). */
  inventory: { overstock: [string, string]; stockout: string } | null;
  growthCategory: string; // grows ~5% a month (growth opportunity)
  highReturnCategory: string | null; // returned about twice as often (returns opportunity)
}

const PRESETS: Record<ProfileId, Preset> = {
  retail_ecommerce: {
    monthlyOrders: 2200,
    smallShare: 0.3,
    smallAvg: 2_200,
    regularAvg: 10_500,
    cogsRate: 0.45,
    shippingPerOrder: 650,
    categories: ["Apparel", "Footwear", "Accessories", "Home"],
    channels: [
      { name: "Google Ads", orderShare: 0.3, spend: 900_000, discountRate: 0.05, returnRate: 0.08 },
      { name: "Meta Ads", orderShare: 0.22, spend: 750_000, discountRate: 0.12, returnRate: 0.28 },
      { name: "Email", orderShare: 0.15, spend: 120_000, discountRate: 0.06, returnRate: 0.06 },
      { name: "Organic", orderShare: 0.33, spend: 0, discountRate: 0.03, returnRate: 0.07 },
    ],
    overheads: [
      { category: "Payroll", amount: 1_900_000 },
      { category: "Rent & utilities", amount: 450_000 },
      { category: "Software", amount: 220_000 },
      { category: "Insurance & other", amount: 200_000 },
    ],
    paymentFeeRate: 0.029,
    inventory: { overstock: ["Home", "Accessories"], stockout: "Footwear" },
    growthCategory: "Apparel",
    highReturnCategory: "Footwear",
  },
  professional_services: {
    monthlyOrders: 120,
    smallShare: 0.35,
    smallAvg: 22_000,
    regularAvg: 190_000,
    cogsRate: 0.4,
    shippingPerOrder: 0,
    categories: ["Bookkeeping", "Tax preparation", "Advisory"],
    channels: [
      { name: "Google Ads", orderShare: 0.3, spend: 450_000, discountRate: 0.03, returnRate: 0.03 },
      { name: "LinkedIn Ads", orderShare: 0.12, spend: 900_000, discountRate: 0.1, returnRate: 0.15 },
      { name: "Referrals", orderShare: 0.38, spend: 0, discountRate: 0.02, returnRate: 0.01 },
      { name: "Website", orderShare: 0.2, spend: 0, discountRate: 0.02, returnRate: 0.02 },
    ],
    overheads: [
      { category: "Payroll", amount: 4_200_000 },
      { category: "Rent & utilities", amount: 480_000 },
      { category: "Software", amount: 160_000 },
      { category: "Insurance & other", amount: 140_000 },
    ],
    paymentFeeRate: 0.025,
    inventory: null,
    growthCategory: "Advisory",
    highReturnCategory: null,
  },
};

export function monthsEnding(endMonth: string, count: number): string[] {
  const [y, m] = endMonth.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (count - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}

export function generateSimulated(profileId: ProfileId, seed: number, endMonth: string, count = 12): Datasets {
  return generateFromPreset(PRESETS[profileId], seed, endMonth, count);
}

export function generateFromPreset(p: Preset, seed: number, endMonth: string, count = 12): Datasets {
  const rand = prng(seed);
  const noise = (spread: number) => 1 + (rand() * 2 - 1) * spread;
  const months = monthsEnding(endMonth, count);
  const sales: SalesFact[] = [];
  const marketing: MarketingFact[] = [];
  const finance: FinanceFact[] = [];
  const inventory: InventoryFact[] = [];
  const catWeights = p.categories.map(() => 0.6 + rand() * 0.8);
  const catTotal = catWeights.reduce((a, b) => a + b, 0);

  months.forEach((month, i) => {
    const season = 1 + 0.1 * Math.sin(((i + 3) / 12) * 2 * Math.PI) + i * 0.006;
    let netRevenueMonth = 0;
    for (const ch of p.channels) {
      let chOrders = 0;
      let chRevenue = 0;
      let chNew = 0;
      p.categories.forEach((category, ci) => {
        for (const size of ["small", "regular"] as const) {
          const share = size === "small" ? p.smallShare : 1 - p.smallShare;
          const trend = category === p.growthCategory ? 1 + 0.05 * i : 1;
          const orders = Math.max(0, Math.round(p.monthlyOrders * season * trend * ch.orderShare * (catWeights[ci] / catTotal) * share * noise(0.06)));
          const avg = size === "small" ? p.smallAvg : p.regularAvg;
          const gross = Math.round(orders * avg * noise(0.05));
          const discounts = Math.round(gross * ch.discountRate * noise(0.1));
          const returnBoost = category === p.highReturnCategory ? 2 : 1;
          const returnsAmount = Math.round(gross * ch.returnRate * returnBoost * noise(0.1));
          const returnedOrders = Math.round(orders * ch.returnRate * returnBoost * noise(0.1));
          // Half of returned goods go back on the shelf, so product cost falls by half the return share.
          const cogs = Math.round(gross * p.cogsRate * (1 - (ch.returnRate * 0.5)));
          const shippingCost = Math.round((orders + returnedOrders) * p.shippingPerOrder * noise(0.04));
          // Lately more of each month's orders are first-time buyers: returning customers are slipping away.
          const recentChurn = i >= months.length - 3 ? 1.15 : 1;
          const newCustomers = Math.round(orders * (ch.spend > 0 ? 0.55 : 0.25) * recentChurn * noise(0.08));
          sales.push({ month, channel: ch.name, productCategory: category, orderSize: size, orders, grossRevenue: gross, discounts, returnsAmount, returnedOrders, cogs, shippingCost, shippingCharged: 0, newCustomers });
          chOrders += orders;
          chRevenue += gross;
          chNew += newCustomers;
          netRevenueMonth += gross - discounts - returnsAmount;
        }
      });
      if (ch.spend > 0) {
        const spend = Math.round(ch.spend * season * noise(0.05));
        marketing.push({ month, channel: ch.name, spend, clicks: Math.round(spend / 110), attributedOrders: chOrders, attributedRevenue: chRevenue, newCustomers: chNew });
      }
    }
    for (const o of p.overheads) finance.push({ month, category: o.category, amount: Math.round(o.amount * noise(0.02)), behavior: "fixed" });
    finance.push({ month, category: "Payment processing", amount: Math.round(netRevenueMonth * p.paymentFeeRate), behavior: "variable" });
  });

  if (p.inventory) inventory.push(...generateInventory(rand, months, p.categories, p.inventory));
  return { sales, marketing, inventory, finance };
}

function generateInventory(rand: () => number, months: string[], categories: string[], cfg: NonNullable<Preset["inventory"]>): InventoryFact[] {
  const rows: InventoryFact[] = [];
  const skus = Array.from({ length: 32 }, (_, i) => {
    const category = categories[i % categories.length];
    const unitCost = Math.round(800 + rand() * 3_700);
    const kind = category === cfg.overstock[0] && i < 24 ? "overstock" : category === cfg.overstock[1] && i < 12 ? "overstock" : category === cfg.stockout && i < 13 ? "stockout" : "healthy";
    return {
      sku: `${category.slice(0, 3).toUpperCase()}-${String(100 + i)}`,
      category,
      unitCost,
      unitPrice: Math.round(unitCost * (2 + rand() * 0.6)),
      monthlyUnits: Math.round((kind === "stockout" ? 150 : 60) + rand() * 80),
      leadTimeDays: 14 + Math.round(rand() * 21),
      kind,
    };
  });
  months.forEach((month) => {
    for (const s of skus) {
      const unitsSold = Math.round(s.monthlyUnits * (0.9 + rand() * 0.2));
      const daily = unitsSold / 30;
      const coverDays = s.kind === "overstock" ? 220 + rand() * 120 : s.kind === "stockout" ? 6 + rand() * 6 : 45 + s.leadTimeDays + rand() * 20;
      rows.push({
        month,
        sku: s.sku,
        category: s.category,
        onHandUnits: Math.round(daily * coverDays),
        unitCost: s.unitCost,
        unitPrice: s.unitPrice,
        unitsSold,
        stockoutDays: s.kind === "stockout" ? 5 + Math.round(rand() * 4) : rand() < 0.1 ? 1 : 0,
        purchasedUnits: Math.round(unitsSold * (s.kind === "overstock" ? 1.1 : 1)),
        leadTimeDays: s.leadTimeDays,
      });
    }
  });
  return rows;
}
