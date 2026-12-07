import { describe, expect, it } from "vitest";
import { checkReply, chatSystemPrompt } from "@/ai/chat";

const TOOLS = JSON.stringify({ revenue: "$12,400", margin: "8.5%", month: "2026-11", estimate: "₪3,200" });

describe("chat number check", () => {
  it("keeps sentences whose numbers the tools returned", () => {
    const text = "Revenue was $12,400 in 2026-11. The margin was 8.5%.";
    expect(checkReply(text, TOOLS)).toEqual({ text, dropped: 0 });
  });

  it("leaves out only the sentence with a number nobody returned", () => {
    const res = checkReply("Revenue was $12,400. That is 37% more than last year. Margin is thin.", TOOLS);
    expect(res).toEqual({ text: "Revenue was $12,400. Margin is thin.", dropped: 1 });
  });

  it("treats list numbering as layout, not as a figure", () => {
    const text = "Do these:\n1. Cut the weakest ad channel.\n2) Raise the small-order fee.\n- Review stock.";
    expect(checkReply(text, TOOLS)).toEqual({ text, dropped: 0 });
  });

  it("drops a whole list line when its only sentence fails, and keeps the rest", () => {
    const res = checkReply("- Save ₪3,200 a month.\n- Save ₪9,999 a month.", TOOLS);
    expect(res).toEqual({ text: "- Save ₪3,200 a month.", dropped: 1 });
  });

  it("returns nothing when every sentence fails", () => {
    expect(checkReply("You will earn $1,000,000.", TOOLS)).toEqual({ text: "", dropped: 1 });
  });

  it("checks Hebrew sentences the same way", () => {
    const res = checkReply("ההכנסות היו ‎$12,400. זה גידול של 50%.", TOOLS);
    expect(res).toEqual({ text: "ההכנסות היו ‎$12,400.", dropped: 1 });
  });
});

describe("chat instructions", () => {
  it("offer changes only to people who may make them", () => {
    const base = { businessName: "Acme", profileLabel: "Retail", locale: "en" as const, demo: false };
    expect(chatSystemPrompt({ ...base, canAct: true })).toContain("propose_action");
    expect(chatSystemPrompt({ ...base, canAct: false })).not.toContain("propose_action");
    expect(chatSystemPrompt({ ...base, locale: "he", canAct: false })).toContain("Hebrew");
  });
});
