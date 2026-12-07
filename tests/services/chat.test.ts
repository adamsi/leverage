import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { runAnalysis } from "@/server/services/analysis";
import { sendChat, type ChatContext } from "@/server/services/chat";
import { syncSimulated } from "@/server/services/sources";
import { transition } from "@/server/services/workflow";
import { listMessages } from "@/server/stores/chat";
import { listOpportunities } from "@/server/stores/opportunities";
import { count, makeOrg, setupTestDb } from "./helpers";

setupTestDb();

type ToolCall = { name: string; args: object };
type Step = { calls: ToolCall[] } | { say: string | ((toolResults: string[]) => string) };

/** A pretend OpenAI: plays a script of tool calls and answers, and records what it was sent. */
const ai = vi.hoisted(() => ({ script: [] as unknown[], requests: [] as { messages: { role: string; content: string }[]; tools: { function: { name: string } }[] }[] }));
vi.mock("openai", () => ({
  default: class {
    chat = {
      completions: {
        create: async (body: (typeof ai.requests)[number]) => {
          ai.requests.push(structuredClone(body));
          const step = ai.script.shift() as Step | undefined;
          if (!step) throw new Error("OpenAI is down");
          if ("calls" in step)
            return { choices: [{ message: { role: "assistant", content: null, tool_calls: step.calls.map((c, i) => ({ id: `c${i}`, type: "function", function: { name: c.name, arguments: JSON.stringify(c.args) } })) } }] };
          const results = body.messages.filter((m) => m.role === "tool").map((m) => m.content);
          return { choices: [{ message: { role: "assistant", content: typeof step.say === "string" ? step.say : step.say(results) } }] };
        },
      },
    };
  },
}));
const play = (...steps: Step[]) => void (ai.script = steps);

async function demoBusiness(name: string) {
  const { org, userId } = await makeOrg(name);
  await syncSimulated(org);
  await runAnalysis(org); // no key yet, so the explanations come from the templates and OpenAI is not asked
  vi.stubEnv("OPENAI_API_KEY", "test");
  const ctx: ChatContext = { org, role: "owner", userId, locale: "en" };
  return { org, ctx, opps: await listOpportunities(org.id, org.dataMode) };
}

async function teammate(orgId: string, role: "editor" | "viewer") {
  const [u] = await db()<{ id: string }[]>`insert into users (clerk_user_id, email) values (${`mate_${role}`}, ${`${role}@example.com`}) returning id`;
  await db()`insert into org_members (org_id, user_id, role) values (${orgId}, ${u.id}, ${role})`;
  return u.id;
}

describe("Chat assistant", () => {
  beforeEach(() => {
    ai.requests = [];
    ai.script = [];
  });
  afterEach(() => vi.unstubAllEnvs());

  it("answers from what the tools returned and saves both sides of the conversation", async () => {
    const { ctx, opps } = await demoBusiness("a");
    play({ calls: [{ name: "list_opportunities", args: {} }] }, { say: ([list]) => `Your biggest one is worth ${JSON.parse(list)[0].estimatedMonthlyImpact.estimate} a month.` });
    const res = await sendChat(ctx, "What should I do first?");
    expect(res.ok && res.reply).toMatch(/^Your biggest one is worth \$[\d,]+ a month\.$/);
    expect(res.ok && res.proposals).toEqual([]);

    // The tool saw this business's opportunities, with the id the model needs to act on one.
    const toolResult = JSON.parse(ai.requests[1].messages.at(-1)!.content);
    expect(toolResult.map((o: { id: string }) => o.id).sort()).toEqual(opps.map((o) => o.id).sort());
    expect(await listMessages({ orgId: ctx.org.id, userId: ctx.userId, mode: "simulated" }, 10)).toMatchObject([
      { role: "user", content: "What should I do first?" },
      { role: "assistant", content: res.ok && res.reply },
    ]);
  });

  it("leaves out a sentence with a number no tool returned", async () => {
    const { ctx } = await demoBusiness("b");
    play({ calls: [{ name: "get_metrics", args: {} }] }, { say: ([m]) => `Revenue was ${JSON.parse(m).revenue}. Next year it will reach $987,654,321.` });
    const res = await sendChat(ctx, "How are we doing?");
    expect(res.ok && res.reply).toMatch(/^Revenue was \$[\d,]+\.\n\n\(Part of the answer was left out/);
    expect(res.ok && res.reply).not.toContain("987");

    play({ say: "You will make $5,000,000." });
    const none = await sendChat(ctx, "And then?");
    expect(none.ok && none.reply).toMatch(/^I couldn't check the numbers/);
  });

  it("keeps each person's conversation to themselves", async () => {
    const { ctx } = await demoBusiness("c");
    const mate = { ...ctx, role: "editor" as const, userId: await teammate(ctx.org.id, "editor") };
    play({ say: "Hello alpha." });
    await sendChat(ctx, "alpha question");
    play({ say: "Hello editor." });
    await sendChat(mate, "editor question");

    const mine = await listMessages({ orgId: ctx.org.id, userId: ctx.userId, mode: "simulated" }, 10);
    expect(mine.map((m) => m.content)).toEqual(["alpha question", "Hello alpha."]);
    // The model was not shown the owner's messages when the editor asked.
    expect(JSON.stringify(ai.requests.at(-1)!.messages)).not.toContain("alpha");
    // Demo and real conversations are kept apart too.
    expect(await listMessages({ orgId: ctx.org.id, userId: ctx.userId, mode: "real" }, 10)).toEqual([]);
  });

  it("proposes a change without making it; the person's confirmation goes through the audited workflow", async () => {
    const { ctx, opps } = await demoBusiness("d");
    const target = opps[0];
    play({ calls: [{ name: "propose_action", args: { opportunityId: target.id, action: "accept", note: "from chat" } }] }, { say: "Confirm with the button." });
    const res = await sendChat(ctx, "Accept the first one");
    expect(res.ok && res.proposals).toEqual([{ opportunityId: target.id, title: target.narrative.en.title, action: "accept", implementedOn: undefined, note: "from chat" }]);
    expect((await listOpportunities(ctx.org.id, "simulated")).find((o) => o.id === target.id)?.status).toBe("new");
    expect(await count("opportunity_events", ctx.org.id)).toBe(0);

    // What the confirm button does.
    expect(await transition(ctx.org.id, ctx.userId, target.id, "accept", { note: "from chat" })).toEqual({ ok: true });
    const [event] = await db()`select user_id, from_status, to_status, note from opportunity_events where org_id = ${ctx.org.id}`;
    expect(event).toEqual({ userId: ctx.userId, fromStatus: "new", toStatus: "accepted", note: "from chat" });
  });

  it("refuses a change that is not possible, or that names another business's opportunity", async () => {
    const { ctx, opps } = await demoBusiness("e");
    const other = await demoBusiness("other");
    ai.requests = [];
    play(
      { calls: [{ name: "propose_action", args: { opportunityId: opps[0].id, action: "implement" } }, { name: "propose_action", args: { opportunityId: other.opps[0].id, action: "accept" } }, { name: "get_opportunity", args: { id: other.opps[0].id } }] },
      { say: "That is not possible." },
    );
    const res = await sendChat(ctx, "Mark it implemented");
    expect(res.ok && res.proposals).toEqual([]);
    const results = ai.requests[1].messages.filter((m) => m.role === "tool").map((m) => JSON.parse(m.content));
    expect(results[0].error).toMatch(/Not possible/);
    expect(results[1]).toEqual({ error: "Opportunity not found." });
    expect(results[2]).toEqual({ error: "Opportunity not found." });
  });

  it("gives a viewer no way to propose changes", async () => {
    const { ctx } = await demoBusiness("f");
    const viewer = { ...ctx, role: "viewer" as const, userId: await teammate(ctx.org.id, "viewer") };
    play({ say: "You can only read." });
    await sendChat(viewer, "Accept everything");
    const names = ai.requests[0].tools.map((t) => t.function.name);
    expect(names).toEqual(["get_metrics", "get_data_coverage", "list_opportunities", "get_opportunity", "get_results"]);
    expect(ai.requests[0].messages[0].content).toContain("can only read");
  });

  it("stops at 20 questions a minute for the business", async () => {
    const { ctx } = await demoBusiness("g");
    for (let i = 0; i < 20; i++) {
      play({ say: "ok" });
      expect((await sendChat(ctx, `q${i}`)).ok).toBe(true);
    }
    expect(await sendChat(ctx, "one more")).toEqual({ ok: false, code: "chat_too_many" });
    expect(ai.requests).toHaveLength(20);
  });

  it("is off without a key or when the business switched AI off, and reports a failed answer", async () => {
    const { ctx } = await demoBusiness("h");
    expect(await sendChat({ ...ctx, org: { ...ctx.org, aiEnabled: false } }, "hi")).toEqual({ ok: false, code: "chat_off" });
    play(); // OpenAI fails
    expect(await sendChat(ctx, "hi")).toEqual({ ok: false, code: "chat_failed" });
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(await sendChat(ctx, "hi")).toEqual({ ok: false, code: "chat_off" });
    expect(ai.requests).toHaveLength(1);
  });
});
