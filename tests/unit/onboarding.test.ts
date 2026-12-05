import { describe, expect, it } from "vitest";
import { keywordProfile, OnboardingSchema, presetProfile } from "@/domain/onboarding";

describe("onboarding", () => {
  it("maps preset industries", () => {
    expect(presetProfile("Online store")).toBe("retail_ecommerce");
    expect(presetProfile("Restaurant or café")).toBe("retail_ecommerce");
    expect(presetProfile("Agency or consulting")).toBe("professional_services");
    expect(presetProfile("Something else")).toBeNull();
  });

  it.each([
    ["handmade jewelry boutique", "retail_ecommerce"],
    ["Coffee shop", "retail_ecommerce"],
    ["Law firm", "professional_services"],
    ["physio clinic", "professional_services"],
    ["xyz", "retail_ecommerce"],
  ] as const)("keywordProfile(%s) = %s", (text, profile) => expect(keywordProfile(text)).toBe(profile));

  const valid = { businessName: "Acme", industry: "Online store", currency: "USD", start: "demo" };

  it("accepts a minimal valid answer set and fills defaults", () => {
    const r = OnboardingSchema.parse(valid);
    expect(r).toMatchObject({ businessName: "Acme", channels: [], systems: [], concern: "" });
  });

  it("rejects an empty or blank business name", () => {
    expect(OnboardingSchema.safeParse({ ...valid, businessName: "" }).success).toBe(false);
    expect(OnboardingSchema.safeParse({ ...valid, businessName: "   " }).success).toBe(false);
  });

  it("rejects unknown currency", () => expect(OnboardingSchema.safeParse({ ...valid, currency: "XYZ" }).success).toBe(false));
});
