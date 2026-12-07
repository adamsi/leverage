import { describe, expect, it } from "vitest";
import { keywordProfile, OnboardingSchema, orgDomains, presetProfile } from "@/domain/onboarding";

describe("onboarding", () => {
  it("maps preset industries", () => {
    expect(presetProfile("online_store")).toBe("retail_ecommerce");
    expect(presetProfile("restaurant")).toBe("retail_ecommerce");
    expect(presetProfile("agency")).toBe("professional_services");
    expect(presetProfile("Online store")).toBeNull(); // labels are not ids
    expect(presetProfile("Something else")).toBeNull();
  });

  it.each([
    ["handmade jewelry boutique", "retail_ecommerce"],
    ["Coffee shop", "retail_ecommerce"],
    ["Law firm", "professional_services"],
    ["physio clinic", "professional_services"],
    ["חנות בגדים ברמת גן", "retail_ecommerce"],
    ["בית קפה שכונתי", "retail_ecommerce"],
    ["משרד רואה חשבון", "professional_services"],
    ["סוכנות דיגיטל", "professional_services"],
    ["קליניקה לפיזיותרפיה", "professional_services"],
    ["xyz", "retail_ecommerce"],
  ] as const)("keywordProfile(%s) = %s", (text, profile) => expect(keywordProfile(text)).toBe(profile));

  const valid = { businessName: "Acme", industry: "online_store", currency: "USD", start: "demo" };

  it("accepts a minimal valid answer set and fills defaults", () => {
    const r = OnboardingSchema.parse(valid);
    expect(r).toMatchObject({ businessName: "Acme", channels: [], systems: [], concern: "", domains: ["sales", "marketing", "inventory", "finance"] });
  });

  it("needs at least one known area of data", () => {
    expect(OnboardingSchema.parse({ ...valid, domains: ["finance", "sales"] }).domains).toEqual(["finance", "sales"]);
    expect(OnboardingSchema.safeParse({ ...valid, domains: [] }).success).toBe(false);
    expect(OnboardingSchema.safeParse({ ...valid, domains: ["hr"] }).success).toBe(false);
  });

  it("reads a business's areas in the standard order, and gives all four when none were stored", () => {
    expect(orgDomains({ domains: ["finance", "sales", "hr"] })).toEqual(["sales", "finance"]);
    expect(orgDomains({})).toEqual(["sales", "marketing", "inventory", "finance"]);
    expect(orgDomains({ domains: [] })).toEqual(["sales", "marketing", "inventory", "finance"]);
  });

  it("rejects an empty or blank business name", () => {
    expect(OnboardingSchema.safeParse({ ...valid, businessName: "" }).success).toBe(false);
    expect(OnboardingSchema.safeParse({ ...valid, businessName: "   " }).success).toBe(false);
  });

  it("returns error codes (translated by the action) as messages", () => {
    const r = OnboardingSchema.safeParse({ ...valid, businessName: "" });
    expect(r.success ? null : r.error.issues[0]?.message).toBe("business_name_required");
  });

  it("accepts ILS", () => expect(OnboardingSchema.safeParse({ ...valid, currency: "ILS" }).success).toBe(true));

  it("rejects unknown currency", () => expect(OnboardingSchema.safeParse({ ...valid, currency: "XYZ" }).success).toBe(false));
});
