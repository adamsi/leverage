import "server-only";
import { z } from "zod";
import { chatSystemPrompt, runChat, type ChatTool } from "@/ai/chat";
import { formatMoney, formatPercent, formatQuantity } from "@/domain/money";
import { allowedActions, nextStatus, type StatusAction } from "@/domain/opportunity-status";
import { implementedEstimate, summarizeResults } from "@/domain/results";
import type { Msg } from "@/domain/types";
import { getProfile } from "@/engine/profiles";
import type { Locale } from "@/i18n/config";
import { DICTIONARIES } from "@/i18n/dictionaries";
import { renderMsg } from "@/i18n/engine";
import { latestAnalysis } from "../stores/analysis";
import { addMessage, chatOverLimit, listMessages } from "../stores/chat";
import { listSources } from "../stores/data";
import { getOpportunity, listOpportunities, listOutcomes, type Opportunity } from "../stores/opportunities";
import type { Org, Role } from "../stores/org";

/** A status change the assistant suggests. Nothing happens until the person confirms it in the app. */
export interface Proposal {
  opportunityId: string;
  title: string;
  action: StatusAction;
  implementedOn?: string;
  note?: string;
}

export interface ChatContext {
  org: Org;
  role: Role;
  userId: string;
  locale: Locale;
}

/** The assistant needs an OpenAI key, and the business's own AI setting switched on. */
export const chatAvailable = (org: Org) => Boolean(process.env.OPENAI_API_KEY) && org.aiEnabled;

/** How many earlier messages the model sees. */
const HISTORY = 12;
const NO_ARGS = { type: "object", properties: {}, additionalProperties: false };

const ProposeInput = z.object({
  opportunityId: z.string().uuid(),
  action: z.enum(["accept", "reject", "implement", "reopen"]),
  implementedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  note: z.string().trim().max(500).optional(),
});

/**
 * What the assistant can look at, always inside this business and its current data mode.
 * Values are formatted here, the same way the pages show them, so the model only copies text.
 * `propose_action` (not offered to viewers) only records a suggestion in `proposals`.
 */
export function chatTools({ org, role, locale }: ChatContext, proposals: Proposal[]): ChatTool[] {
  const t = DICTIONARIES[locale].common;
  const money = (cents: number) => formatMoney(cents, org.currency);
  const msg = (m: Msg) => renderMsg(m, locale, org.currency);
  const brief = (o: Opportunity) => ({
    id: o.id,
    title: o.narrative[locale].title,
    kind: t.kind[o.finding.kind],
    status: o.status,
    mainResult: `${msg(o.finding.headline.label)}: ${formatQuantity(o.finding.headline, org.currency, locale)}`,
    estimatedMonthlyImpact: o.impactMonthly > 0 ? { estimate: money(o.impactMonthly), low: money(o.impactLow), high: money(o.impactHigh) } : t.noMoneyEstimate,
    confidence: t.level[o.confidenceLevel],
    risk: t.level[o.riskLevel],
    stillDetected: o.detected,
  });

  const tools: ChatTool[] = [
    {
      name: "get_metrics",
      description: "The business's headline numbers from the latest analysis: revenue, operating profit and margin for the latest month, the month before, and the monthly trend.",
      parameters: NO_ARGS,
      async run() {
        const m = (await latestAnalysis(org.id, org.dataMode)).lastSuccess?.result?.metrics;
        if (!m?.month) return { note: "There is no analysis with sales data yet." };
        return {
          month: m.month,
          revenue: money(m.revenue),
          operatingProfit: money(m.operatingProfit),
          margin: formatPercent(m.margin, 1),
          monthBefore: m.previous && { revenue: money(m.previous.revenue), operatingProfit: money(m.previous.operatingProfit), margin: formatPercent(m.previous.margin, 1) },
          trend: m.trend.map((x) => ({ month: x.month, netRevenue: money(x.netRevenue), grossProfit: money(x.grossProfit), operatingProfit: money(x.operatingProfit) })),
        };
      },
    },
    {
      name: "get_data_coverage",
      description: "Which data the business has loaded (kind, source, months covered) and what each check of the analysis could or could not look at, with the reason.",
      parameters: NO_ARGS,
      async run() {
        const [sources, analysis] = await Promise.all([listSources(org.id), latestAnalysis(org.id, org.dataMode)]);
        return {
          data: sources
            .filter((s) => s.isSimulated === (org.dataMode === "simulated"))
            .map((s) => ({ kind: s.category, source: s.kind, rows: s.rows, months: s.months, lastMonth: s.lastMonth })),
          checks: (analysis.lastSuccess?.result?.coverage ?? []).map((c) => ({ check: t.analyzer[c.analyzer], status: c.status, reason: msg(c.reason) })),
        };
      },
    },
    {
      name: "list_opportunities",
      description: "Every opportunity the analysis found, with its id, status (new, accepted, rejected, implemented), main result and estimated monthly impact. Largest impact first.",
      parameters: NO_ARGS,
      async run() {
        return (await listOpportunities(org.id, org.dataMode)).map(brief);
      },
    },
    {
      name: "get_opportunity",
      description: "One opportunity in full: the problem, why it happens, what to do, the facts behind it, assumptions, limits, and which status changes are possible now.",
      parameters: { type: "object", properties: { id: { type: "string", description: "The opportunity id from list_opportunities" } }, required: ["id"], additionalProperties: false },
      async run(args) {
        const o = await getOpportunity(org.id, String((args as { id?: unknown })?.id ?? ""));
        if (!o || o.dataMode !== org.dataMode) return { error: "Opportunity not found." };
        const n = o.narrative[locale];
        const f = o.finding;
        return {
          ...brief(o),
          problem: n.problem,
          why: n.rootCause,
          whatToDo: n.recommendedAction,
          facts: Object.values(f.facts).map((v) => (typeof v === "string" ? v : "key" in v ? msg(v) : `${v.name}: ${formatQuantity(v, org.currency, locale)}`)),
          assumptions: f.assumptions.map(msg),
          limitations: f.limitations.map(msg),
          riskReason: msg(f.risk.reason),
          implementedOn: o.implementedOn,
          possibleActions: allowedActions(o.status),
        };
      },
    },
    {
      name: "get_results",
      description: "Results of implemented opportunities: the estimate since implementation next to what the person recorded as verified, per opportunity and in total.",
      parameters: NO_ARGS,
      async run() {
        const [opps, outcomes] = await Promise.all([listOpportunities(org.id, org.dataMode), listOutcomes(org.id)]);
        const byId = new Map(opps.map((o) => [o.id, o]));
        const { rows, totals } = summarizeResults(opps.map((o) => ({ ...o, outcomes: outcomes.filter((x) => x.opportunityId === o.id) })), new Date());
        return {
          totals: { estimatedToDate: money(totals.expected), verifiedToDate: money(totals.actual), monthlyEstimateOfImplemented: money(totals.monthlyRunRate) },
          implemented: rows.map((r) => {
            const o = byId.get(r.id)!;
            return {
              id: o.id,
              title: o.narrative[locale].title,
              implementedOn: o.implementedOn,
              monthlyEstimate: money(implementedEstimate(o)),
              monthsLive: r.monthsLive,
              monthsWithRecordedResult: r.monthsRecorded,
              estimatedToDate: money(r.expected),
              verifiedToDate: money(r.actual),
              difference: money(r.variance),
            };
          }),
        };
      },
    },
  ];
  if (role === "viewer") return tools;

  tools.push({
    name: "propose_action",
    description: "Suggest a status change for one opportunity. Nothing changes: the person sees a button and must confirm. implementedOn (YYYY-MM-DD) is only for 'implement'; leave it out for today.",
    parameters: {
      type: "object",
      properties: {
        opportunityId: { type: "string" },
        action: { type: "string", enum: ["accept", "reject", "implement", "reopen"] },
        implementedOn: { type: "string", description: "YYYY-MM-DD, not in the future" },
        note: { type: "string", description: "Optional short reason, saved in the opportunity's history" },
      },
      required: ["opportunityId", "action"],
      additionalProperties: false,
    },
    async run(args) {
      const p = ProposeInput.safeParse(args);
      if (!p.success) return { error: "Invalid request." };
      const o = await getOpportunity(org.id, p.data.opportunityId);
      if (!o || o.dataMode !== org.dataMode) return { error: "Opportunity not found." };
      if (!nextStatus(o.status, p.data.action)) return { error: `Not possible: this opportunity is "${o.status}".`, possibleActions: allowedActions(o.status) };
      const implementedOn = p.data.action === "implement" ? (p.data.implementedOn ?? new Date().toISOString().slice(0, 10)) : undefined;
      proposals.push({ opportunityId: o.id, title: o.narrative[locale].title, action: p.data.action, implementedOn, note: p.data.note || undefined });
      return { shownToPerson: true, changed: false, message: "A confirm button is now shown. Nothing has changed yet." };
    },
  });
  return tools;
}

export type ChatResult = { ok: true; reply: string; proposals: Proposal[] } | { ok: false; code: "chat_off" | "chat_too_many" | "chat_failed" };

/**
 * One question and its answer. The question is saved first (it counts towards the limit), the
 * answer after it passed the number check. Logs one line, without any of the text.
 */
export async function sendChat(ctx: ChatContext, text: string): Promise<ChatResult> {
  const { org, role, userId, locale } = ctx;
  if (!chatAvailable(org)) return { ok: false, code: "chat_off" };
  if (await chatOverLimit(org.id)) return { ok: false, code: "chat_too_many" };
  const owner = { orgId: org.id, userId, mode: org.dataMode };
  const history = await listMessages(owner, HISTORY);
  await addMessage(owner, "user", text);

  const t0 = Date.now();
  const proposals: Proposal[] = [];
  const copy = DICTIONARIES[locale].app.chat;
  try {
    const res = await runChat({
      system: chatSystemPrompt({ businessName: org.name, profileLabel: getProfile(org.industryProfile).label, locale, demo: org.dataMode === "simulated", canAct: role !== "viewer" }),
      history: history.map(({ role, content }) => ({ role, content })),
      text,
      tools: chatTools(ctx, proposals),
    });
    const reply = !res.text ? copy.unverified : res.dropped ? `${res.text}\n\n${copy.droppedNote}` : res.text;
    await addMessage(owner, "assistant", reply);
    console.info(JSON.stringify({ event: "chat", org: org.id, ms: Date.now() - t0, rounds: res.rounds, tools: res.toolsUsed, dropped: res.dropped, proposals: proposals.length }));
    return { ok: true, reply, proposals };
  } catch (err) {
    console.error(JSON.stringify({ event: "chat", org: org.id, ms: Date.now() - t0, outcome: "failed", error: (err as Error).message }));
    return { ok: false, code: "chat_failed" };
  }
}
