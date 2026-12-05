import OpenAI from "openai";
import { keywordProfile } from "@/domain/onboarding";
import { PROFILES, type ProfileId } from "@/engine/profiles";
import { MODEL } from "./narrate";

/** Map a free-text industry to an existing profile id only (never numbers). Falls back to keywords. */
export async function mapIndustryText(text: string): Promise<{ profile: ProfileId; source: "ai" | "keywords" }> {
  const fallback = { profile: keywordProfile(text), source: "keywords" as const };
  if (!process.env.OPENAI_API_KEY) return fallback;
  try {
    const ids = Object.keys(PROFILES);
    const client = new OpenAI({ timeout: 8_000, maxRetries: 0 });
    const res = await client.chat.completions.create({
      model: MODEL,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "industry",
          strict: true,
          schema: { type: "object", additionalProperties: false, required: ["profile"], properties: { profile: { type: "string", enum: ids } } },
        },
      },
      messages: [
        { role: "system", content: `Pick the closest business profile. retail_ecommerce = sells physical products (holds stock). professional_services = sells time or expertise (no stock).` },
        { role: "user", content: text.slice(0, 200) },
      ],
    });
    const profile = JSON.parse(res.choices[0]?.message?.content ?? "{}").profile;
    return ids.includes(profile) ? { profile, source: "ai" } : fallback;
  } catch {
    return fallback;
  }
}
