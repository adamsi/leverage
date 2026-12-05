# Plan — Leverage MVP: AI Business Profit Intelligence Platform

## Approved changes (user review, 2026-12-05)

Status: **plan approved.** DB_URL is Postgres. These additions are part of the MVP:

### A1. Brand and visual direction
- Use the supplied logo (`public/brand/leverage-logo-source.webp`). Cut a clean version from it: transparent PNG/SVG mark (the blue→violet arrow) plus wordmark; favicon and app icon from the mark. Brand colours come from the logo: blue `#0A84FF`-ish → indigo/violet gradient, ink navy `#0B1530`-ish for text. Sample the exact values from the image.
- UI: **intuitive, simple, big type, beautiful and distinctive.** Large KPI numerals (tabular), generous spacing, few elements per screen, one clear primary action per page, plain-language labels. Not a generic admin template: a distinctive display font for headings plus a clean sans for body, subtle gradient accents taken from the logo, soft depth.

### A2. Landing page (public, `/`)
- A "wow" marketing landing page: hero with animated gradient or mesh and the logo mark, headline about hidden profit, an animated live-looking product preview (KPI counters ticking up, a profit-bridge chart drawing in), a "how it works" section (Connect → Analyze → Act → Verify), a section on why disconnected systems hide losses, the three example opportunity cards, a trust section ("AI never invents numbers"), and a CTA to sign up. Scroll-triggered reveals, respecting `prefers-reduced-motion`.
- Inspiration for effects, fonts and CSS may be taken from Rulebell's frontend (`Mador-Dev/rulebell`, `frontend/`; attach it with `add_repo` to read it). Take inspiration only; don't copy its brand.

### A3. Bootstrap questionnaire (onboarding)
- After first sign-in, a short step-by-step questionnaire (one question per screen, big tappable preset chips, **always a free-text option too**, progress bar, back/skip):
  business name; industry (presets map to profiles + "Other: describe"); business model (online / physical store / services / B2B / mixed); monthly revenue band; sales and marketing channels used (multi-select); systems they use today (multi-select: Shopify, Square, QuickBooks, Xero, Google Ads, Meta, spreadsheets, …); biggest concern (presets + free text); currency.
- Answers are stored on the org (`onboarding_answers` jsonb). Deterministic mapping from presets → industry profile and settings. Free text may be mapped by AI to an **existing profile id plus labels only** (structured output, validated, never numbers), falling back to the closest preset.
- The final step chooses how to start: "Explore with demo data (simulated)", "Upload files" or "Connect Gmail". Demo data is still clearly labelled.

### A4. Data sources: file upload and Gmail (real, not simulated)
- **File upload:** CSV and XLSX for each of the four categories, with a downloadable template per category, a column-mapping step when headers differ, zod validation with row-level errors shown, and a preview before import. Parsed rows go to the same normalized fact tables with `source_id` of an `upload` data source (`is_simulated=false`). The original file is not stored (parse in the request; keeps the free tier simple). An import is idempotent per file hash.
- **Gmail:** connect via Google OAuth with the read-only Gmail scope. Preferred route: Clerk's Google connection with the extra `gmail.readonly` scope and `clerkClient.users.getUserOauthAccessToken`, so no extra secrets are needed if it is configured in Clerk. Search for emails with CSV/XLSX attachments (invoices, receipts, reports, exports) → user picks messages → attachments go through the **same file-import pipeline** (category, mapping, preview). No free-form AI number extraction from email bodies in the MVP (keeps "AI never invents numbers" airtight). If the Google/Clerk config is missing, the Gmail card shows "Setup required" and the steps are listed in the manual-steps checklist.
- Data Sources page lists each source with type (Simulated / File upload / Gmail), last import, row counts and errors. Analysis uses all non-simulated sources when present. **Simulated and real data are never mixed in one analysis.** If any real source exists, the user chooses which to analyze, and the banner reflects it.

### A5. Delivery
- Keep the MVP simple and not over-engineered. Cut anything in the plan above that does not serve the requirements.
- Finish with: everything verified working, screenshots of the main pages (landing, onboarding, dashboard, opportunities, opportunity detail, data sources, results, settings, mobile dashboard) committed under `docs/screenshots/`.

## Goals

1. A working, deployable MVP (on the Vercel free plan) that shows an SMB owner, at an executive level, **where money is leaking and how much they could recover each month**. Every dollar figure must trace back to a calculation on their data.
2. A modular analysis engine: deterministic rules and calculations across sales, marketing, inventory and finance find cross-department problems. AI only explains them and never produces a number.
3. A recommendation workflow that tracks each opportunity from estimate to verified result, keeping estimates and verified figures visibly separate.
4. Rulebell-level engineering quality in a much smaller system: one clear source of truth, pure business logic, explicit contracts, observable flows, small surface area.

## Current state of the repository

- `adamsi/leverage` has no application code yet. It contains `CLAUDE.md` and `.claude/skills/` only.
- Notion has no pages about Leverage (searched). There are no earlier decisions to reuse.
- The cloud environment defines `DB_URL`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `OPENAI_API_KEY`. They are **not loaded in the current container** because they load when a session starts. A new session, or pasting them into a local `.env`, is needed before anything can run against the real DB, Clerk or OpenAI (see Risks).

## Explicit requirements (from the brief)

| # | Requirement |
|---|---|
| R1 | Executive dashboard: monthly revenue, operating profit, profit margin, estimated monthly improvement potential, number of opportunities |
| R2 | Opportunity cards: title, estimated impact, problem, root cause, recommended action, risk level, confidence level, supporting data and calculations |
| R3 | Realistic fictional data. Three example opportunities: ad budget optimization, inventory and purchasing optimization, operational and customer cost reduction |
| R4 | Examples configurable per industry and business model |
| R5 | Modular engine relating sales, marketing, inventory, finance, operations and customers, including cross-area effects |
| R6 | Deterministic calculations and rules first. AI interprets, explains root causes and writes recommendations |
| R7 | AI never invents financial numbers. Every estimate comes from a calculation |
| R8 | Every recommendation includes supporting data, calculations, assumptions and limitations |
| R9 | Pluggable integration architecture covering the categories Sales, Marketing, Inventory and Finance; simulated data first; supports future providers and business types |
| R10 | Simulated data is never presented as real connected data |
| R11 | Tracking: review, accept or reject, mark implemented, implementation date, record actual results, expected vs actual |
| R12 | Estimated savings visually and semantically distinct from verified results |
| R13 | Pages: Executive Dashboard, Profit Opportunities, Opportunity Details, Data Sources, Results Tracking, Settings |
| R14 | Clean, minimal, professional typography, subtle colours, high-quality charts, clear financial metrics, responsive, simple navigation |
| R15 | Functional (not static), reusable components, business logic separate from UI, persistent storage, realistic seed data, loading, empty and error states, modular, production-ready, simple |
| R16 | Out of scope: ERP, employee management, autonomous agents, automatic execution, complex simulations, many integrations |
| R17 | Deploy entirely on the Vercel free (Hobby) plan |
| R18 | Engineering standards inspired by Rulebell (architecture, code, auth, clean code) |

## Inferred requirements

- **I1 Multi-tenant isolation.** Every row belongs to an organization (`org_id`). The org is resolved on the server from the signed-in user, never taken from the client. One org per user for now; the schema already allows several members.
- **I2 Exact money.** Store money as integer minor units (cents) plus an ISO currency code per org. No floating-point money. Show amounts in the org's currency (Rulebell: "money carries its own currency").
- **I3 Stable opportunity identity.** Re-running the analysis updates an opportunity in place (key = analyzer + subject) and never resets the user's status or results. An opportunity that is no longer detected is marked as such, not deleted.
- **I4 Observable flows.** Each data sync and analysis run writes a status row (`running` → `succeeded` / `failed` with a reason). The UI shows the last run, when it happened and any error. This is the Rulebell rule that every unit of work ends done or failed with a reason.
- **I5 Audit trail.** Every status change on an opportunity is recorded (who, when, from → to, note).
- **I6 Impact as a range.** Show a point estimate plus a low/high range from assumption sensitivity. Executives should see the uncertainty, not false precision.
- **I7 Confidence and risk are deterministic.** Confidence comes from data coverage (months of history, completeness, variance). Risk comes from analyzer rules. Neither comes from AI.
- **I8 AI is optional at runtime.** Without an OpenAI key, or on failure or timeout, deterministic template text is shown and labelled as such. The app never breaks because a model didn't answer. AI output is cached per finding so the same input is never paid for twice.
- **I9 Numeric guard.** AI text is checked: every number in it must match a number in the finding's evidence. Otherwise it is rejected and the template text is used.
- **I10 "Simulated" label everywhere it matters.** It is a data-source property (`is_simulated`), shown as a badge on Data Sources, a persistent banner in the app shell, and a note on every opportunity built from simulated data.
- **I11 Onboarding.** On first sign-in an org is created with a business profile (name, industry, currency) and connected to the simulated sources, then the first analysis runs. The user lands on a populated dashboard in seconds.
- **I12 Health and build identity.** `GET /api/health` (DB reachable). Settings shows the commit SHA (Rulebell build identity).
- **I13 Accessibility basics.** Semantic HTML, keyboard navigation, colour is never the only signal (the estimated vs verified distinction also uses labels and patterns), WCAG AA contrast.

## Architecture

### Stack (chosen for the Vercel free plan and simplicity)

| Concern | Choice | Why |
|---|---|---|
| App | **Next.js (App Router) + TypeScript (strict)**, a single app with no monorepo | Native to Vercel. Server Components and Server Actions remove the need for a separate API service. |
| UI | Tailwind CSS v4 + small in-house component set (shadcn/ui-style primitives on Radix) | Minimal, accessible, owned code |
| Charts | Recharts, styled with shared chart tokens (follow the `dataviz` skill) | Mature, SSR-friendly, enough for line, bar, waterfall and range charts |
| Auth | **Clerk** (`@clerk/nextjs`) as identity provider only | Same split as Rulebell: Clerk proves who you are, and our DB owns users, orgs and access |
| DB | **Postgres at `DB_URL`** (Neon or Supabase; free tier). Raw SQL via `postgres` (porsager), no ORM | Same approach as Rulebell: one schema file, typed store modules, raw SQL |
| Validation | zod at every boundary (form input, DB rows → domain, AI output, connector output) | Explicit contracts |
| AI | OpenAI with structured output (JSON schema). Model set by `OPENAI_MODEL` (default: a current small, low-cost model) | Key already provisioned |
| Tests | Vitest (engine, guard, services) + PGlite (in-process Postgres) for store tests + Playwright e2e | Runs in CI with no external services |

### Layers (dependencies point inward only)

```
src/
  app/                    # routes and layouts only: read via services, render components
    (marketing)/          # public landing + sign-in/up
    (app)/                # authenticated shell: dashboard, opportunities, opportunities/[id],
                          #   data-sources, results, settings
    api/health/route.ts
  components/             # presentational: ui/, charts/, opportunity/, metrics/, states/
  domain/                 # shared types + zod schemas (Money, Opportunity, Status, Finding, …)
  engine/                 # PURE: no IO, no React, no DB. Input datasets → metrics + findings
    metrics.ts            #   overview metrics (revenue, operating profit, margin, trend)
    analyzers/            #   one file per analyzer, common Analyzer interface
      ad-spend.ts
      inventory.ts
      ops-customer-cost.ts
    profiles/             #   industry profiles (config, not code): thresholds, benchmarks,
                          #   enabled analyzers, labels
    evidence.ts           #   Calculation/Assumption/Limitation builders
    confidence.ts         #   deterministic confidence + risk scoring
    index.ts              #   runEngine(datasets, profile) → EngineResult
  integrations/
    connector.ts          # Connector interface: {provider, category, kind:'simulated'|'live',
                          #   fetch(ctx, range) → normalized records (zod-validated)}
    registry.ts           # provider list by category
    simulated/            # deterministic seeded generator, parameterized by profile
  ai/
    narrate.ts            # finding → {title, problem, rootCause, action} via structured output
    guard.ts              # numeric guard (I9)
    templates.ts          # deterministic fallback text per analyzer
  server/                 # the only place that touches the DB, Clerk or OpenAI
    db.ts                 # pool (serverless-safe: small max, prepare:false for poolers)
    auth.ts               # requireContext() → {userId, orgId, role}; one entry point
    stores/               # raw-SQL modules per table group
    services/             # use cases: onboarding, sync, analysis-run, opportunity-workflow,
                          #   outcomes, settings
    actions/              # Server Actions: zod-validate input → service → revalidate
db/schema.sql             # CREATE TABLE/INDEX IF NOT EXISTS only (Rulebell rule)
scripts/db-apply.ts       # applies schema.sql (run during Vercel build, single run)
scripts/seed.ts           # creates a demo org locally from the simulated generator
```

Rules:
- `engine/` is pure and fully unit-tested. It never imports from `server/`, `ai/` or React.
- UI never contains business calculations. Pages call services; components only format.
- One `requireContext()` resolves Clerk user → internal user → org. Every store function takes `orgId` as its first argument, and every SQL query filters by it.
- Server Actions return typed results `{ok:true,data} | {ok:false,error:{code,message}}` with stable error codes (Rulebell's exact error bodies).

### Data flow (the core loop)

```
Simulated connector (per category) ──sync──▶ normalized tables (sales, marketing, inventory, finance)
        │                                      │  sync_runs: running → succeeded/failed
        ▼                                      ▼
  data_sources (is_simulated=true)      loadDatasets(orgId, window)
                                               │
                                               ▼
                               runEngine(datasets, industryProfile)   ← pure, deterministic
                                               │  Findings: impact (cents, range), calculations,
                                               │  assumptions, limitations, confidence, risk
                                               ▼
                               narrate(finding) ── guard ──▶ AI text, or template on failure
                                               │  cached by finding hash (narrations table)
                                               ▼
                           upsert opportunities by key (keep status/outcomes)
                           analysis_runs: running → succeeded/failed
                                               │
                                               ▼
                 Dashboard · Opportunities · Details · Results (estimated vs verified)
```

Runs are triggered on demand ("Run analysis" / "Re-sync") and on onboarding. They run synchronously inside the request: the engine takes milliseconds, and narrations run in parallel with a per-call timeout, so the request fits the Hobby function limit. No queue or worker is needed. Optional: one daily Vercel Cron (Hobby allows daily) that re-runs analysis for active orgs. P2, not in this milestone.

### Persistence (db/schema.sql)

- `users` (id, clerk_user_id unique, email, created_at)
- `organizations` (id, name, industry_profile, currency, created_at)
- `org_members` (org_id, user_id, role)
- `data_sources` (id, org_id, category, provider, is_simulated, status, last_synced_at, last_error)
- `sync_runs` (id, org_id, source_id, status, started_at, finished_at, records, error)
- Normalized monthly facts (all amounts in cents):
  - `sales_facts` (org_id, source_id, month, channel, product_category, customer_segment, orders, gross_revenue, discounts, returns_amount, returned_orders, cogs, new_customers)
  - `marketing_facts` (org_id, source_id, month, channel, spend, clicks, attributed_orders, attributed_revenue, new_customers)
  - `inventory_facts` (org_id, source_id, month, sku, category, on_hand_units, unit_cost, units_sold, stockout_days, purchased_units, lead_time_days)
  - `finance_facts` (org_id, source_id, month, category, amount, behavior fixed/variable)
- `analysis_runs` (id, org_id, status, started_at, finished_at, engine_version, findings_count, error)
- `opportunities` (id, org_id, key unique per org, analyzer, impact_monthly / impact_low / impact_high, currency, confidence_score, confidence_level, risk_level, evidence jsonb, narrative jsonb, narrative_source ai|template, status, detected (bool, still detected), based_on_simulated, first_run_id, last_run_id, implemented_on date, timestamps)
- `opportunity_events` (id, opportunity_id, org_id, user_id, from_status, to_status, note, at)
- `outcomes` (id, opportunity_id, org_id, month, actual_impact, source user_reported | measured, note, recorded_by, at)
- `narrations` (finding_hash pk, prompt_version, model, output jsonb, created_at): an AI cache shared by identical inputs

`db-apply` runs the file at build time (`"vercel-build": "tsx scripts/db-apply.ts && next build"`). It is idempotent, creates only, and never runs at request time (avoids serverless concurrency on DDL).

## The analysis engine (detail)

Common interface:

```ts
interface Analyzer {
  id: 'ad_spend' | 'inventory' | 'ops_customer_cost';
  areas: Area[];                                  // which departments it relates
  appliesTo(profile, datasets): Applicability;    // e.g. no inventory data → not applicable + reason
  analyze(datasets, profile): Finding[];          // pure
}
interface Finding {
  key; analyzer; subject;
  impact: { monthly: Cents; low: Cents; high: Cents };
  calculations: Calculation[];   // {label, formula (human-readable), inputs:{name,value,unit}[], result}
  dataPoints: DataPoint[];       // the supporting figures, chart-ready
  assumptions: string[]; limitations: string[];
  confidence: {score:0..100, level:'low'|'medium'|'high', drivers:string[]};
  risk: {level:'low'|'medium'|'high', reason:string};
  facts: Record<string, number|string>;   // the only numbers AI may cite
}
```

The three example analyzers, each crossing department boundaries (the "full company view" pitch):

1. **Ad budget optimization (Marketing × Sales × Customer × Finance)**
   Per channel: spend, attributed revenue, **contribution margin after COGS, returns and discounts**, not just ROAS. Also new-customer cost and repeat behaviour by segment. The finding: a channel with a good ROAS whose customers return heavily or never repurchase, so it loses money on a margin basis.
   Impact = budget moved from below-breakeven channels to channels with margin headroom, using **diminishing returns** (only a configurable share of the observed marginal efficiency is assumed, set in the profile), minus the margin lost from cut spend.
2. **Inventory and purchasing optimization (Inventory × Sales × Finance)**
   Per SKU: days of cover vs lead time, sell-through, dead and slow stock. Finance supplies the holding-cost rate. Stockout days × daily margin give lost profit.
   Impact = monthly holding cost freed by reducing overstock to target cover, plus margin recovered from top stockout SKUs, minus expediting and markdown cost assumptions.
3. **Operational and customer cost reduction (Finance × Sales × Operations × Customer)**
   Cost to serve per segment and channel: returns, refunds, payment fees, shipping subsidy and support cost allocated per order. This identifies **unprofitable segments or order types**, for example small orders under a free-shipping threshold, or a high-return category.
   Impact = cost removed by a specific lever (threshold change or return-policy change), adjusted for an assumed order-volume loss set in the profile.

**Industry profiles** (`engine/profiles/*.ts`, validated by zod) hold thresholds, benchmark ranges, holding-cost rates, attribution haircut, enabled analyzers and labels. They ship with `retail_ecommerce` (the demo business) and `professional_services` (inventory analyzer not applicable, which shows the engine adapts). Adding an industry is a new profile file plus, optionally, a generator preset. No engine changes.

**Overview metrics:** monthly revenue (net), gross profit, operating profit = gross profit − operating expenses (finance facts), margin %, 12-month trend, improvement potential = Σ impact of open + accepted opportunities (rejected and implemented excluded; implemented counts under Results).

## AI layer

- Input: the Finding's `facts`, calculations, assumptions and limitations, plus the profile label. Output (zod and JSON schema): `{title, problem, rootCause, recommendedAction, caveats}`. Temperature 0. `PROMPT_VERSION` is stored with each cached narration.
- **Numeric guard:** extract every number, %, or currency amount from the output and require it to match a value in `facts` (with formatting tolerance). Otherwise reject → template.
- Cache by `sha256(prompt_version + model + canonical finding)`. A re-run with unchanged data costs nothing.
- Template fallback per analyzer, built from the same facts. The UI shows a small "AI-written explanation" or "Standard explanation" label.
- The UI never displays an AI-produced figure. Every number on the page comes from `impact` / `calculations` / `dataPoints`.

## Integrations

- `Connector` interface + `registry` keyed by category. Each connector returns normalized records validated by zod before insert.
- MVP: one `simulated` provider per category (4). Planned future providers are listed in the registry as `coming soon` with no code (e.g. Shopify, Square, QuickBooks, Xero, Google Ads, Meta Ads) so the architecture is visible without dozens of integrations.
- Simulated generator: a seeded PRNG gives the same data every time for a given org seed, parameterized by profile. It embeds real-looking patterns the analyzers should find: one channel with a high return rate, overstock in 2 categories and stockouts in 3 top SKUs, small-order shipping subsidy. 12 to 18 months of history.
- Data Sources page: per category it shows provider, the **"Simulated" badge**, last sync, record counts, sync status and errors, and "Re-sync". Planned providers are shown disabled.

## Recommendation tracking (state machine)

```
new ──▶ accepted ──▶ implemented (date required) ──▶ (outcomes recorded monthly)
  └──▶ rejected (reason optional) ──▶ (can reopen → new)
accepted ──▶ rejected   |   any ──▶ new via "reopen" (audited)
```

- Transitions live in a pure `domain/opportunity-status.ts` and are tested. Invalid transitions return `invalid_transition`.
- Outcomes are monthly actual impact entries, `source = user_reported` for now. The `measured` value is reserved for when real connected data lets us compute it from the facts (not built on simulated data, so we don't present simulated "verification").
- Results page: expected (cumulative estimate since implementation) vs actual (sum of recorded outcomes) per opportunity and in total. A chart where **estimated is a dashed or hatched neutral series and verified is a solid accent series**, labelled in words too. Totals cards: "Estimated (not verified)" vs "Verified results".

## UI and pages

Shell: left sidebar (collapses to a top bar with a menu on mobile) with the six pages, the org name, a user menu (Clerk `UserButton`), and a persistent thin **"Demo data: simulated sources"** banner while any source is simulated. Typography: Inter (or Geist), tabular numbers for figures. A neutral slate palette with one accent. Positive and negative colours used sparingly. Dark mode via CSS variables (cheap to add with tokens).

1. **Executive Dashboard**: 5 KPI tiles (revenue, operating profit, margin, monthly improvement potential, opportunity count) with month-over-month change. Revenue and operating profit trend (12 mo). "Profit bridge" waterfall (current operating profit → + each opportunity → potential). Top opportunities as cards. Last analysis run status with a "Run analysis" button.
2. **Profit Opportunities**: card grid / list. Filters by status, area and risk; sort by impact or confidence. Each card: title, impact (monthly + range), problem one-liner, root cause, recommended action, risk and confidence chips, link to details.
3. **Opportunity Details**: full narrative. Impact hero with range. **Calculations table** (formula, inputs, result). Supporting data chart(s). Assumptions and limitations lists. Confidence drivers. Data sources used (with simulated badge). Status workflow controls. Activity log. Outcome entry form and expected-vs-actual mini chart.
4. **Data Sources**: as above.
5. **Results Tracking**: totals (estimated vs verified), chart, table of implemented opportunities (implementation date, expected/month, actual to date, variance).
6. **Settings**: business profile (name, industry profile, currency); AI explanations on/off; "Reset demo data" (re-generate simulated data and re-run); build info. No user management beyond Clerk's.

States: every data region has loading (`loading.tsx` + skeletons), empty (e.g. "No opportunities yet — run analysis", "Nothing implemented yet"), and error (`error.tsx` boundaries with retry and a stable error code) states.

## Implementation phases

| Phase | Content | Depends on | Acceptance (verifiable) |
|---|---|---|---|
| **1. Foundation** | Next.js scaffold, strict TS, ESLint, Prettier, Vitest, Playwright, Tailwind tokens, app shell + nav, Clerk middleware and sign-in, `db/schema.sql` + `db-apply`, `requireContext()` + onboarding (user → org), `/api/health`, CLAUDE.md sections (architecture, persistence, flows, auth, local run) | — | `npm run build`, `typecheck`, `lint`, `test` pass. Sign-in creates a user and an org once (idempotent). Health returns 200 with DB ok. |
| **2. Engine** (pure) | domain types, money utils, profiles, metrics, 3 analyzers, evidence, confidence/risk, `runEngine` | domain types only (parallel with 1) | Golden-fixture tests: fixed dataset → exact cents for each impact, range, confidence. Each finding has ≥1 calculation, assumption and limitation. Professional-services profile marks inventory as not applicable. |
| **3. Integrations & sync** | Connector interface, registry, seeded simulated generator (both profiles), sync service + `sync_runs`, store modules | 1, 2 (types) | Sync writes facts and status rows. Running it twice gives no duplicates. Generator output is deterministic. A forced failure records `failed` + error. Engine on generated data finds the 3 example opportunities. |
| **4. AI narration** | narrate + structured output, guard, templates, cache, timeout and fallback | 2 | Guard tests: invented number → rejected → template. No key → template, labelled. Cache hit → no API call. |
| **5. Analysis run + opportunity persistence** | run service, upsert by key, "no longer detected", status state machine, events, outcomes | 2, 3, 4 | Re-run keeps status and outcomes. Transitions validated and audited. Cross-org access impossible (test: org B cannot read or mutate org A's opportunity). |
| **6. Pages & components** | 6 pages, charts, cards, states, responsive, simulated banner | 5 (parallel subagents per page group once components exist) | Every page renders real DB data. Loading, empty and error states reachable. Layout holds at 375px and 1440px. |
| **7. Validation & deploy readiness** | Playwright e2e of all flows, screenshots, `vercel.json`/build script, README, manual-steps checklist | all | e2e green. Production build green. Screenshots of each page. |

Phases 1 and 2 run in parallel (no shared files). In phase 6, page groups (Dashboard/Opportunities/Details · Data Sources/Settings · Results) can be split across subagents once the shared components exist.

## Acceptance criteria (MVP)

- AC1: A new user signs in → lands on a populated dashboard showing all 5 KPIs from the simulated retail business, with a visible "simulated data" banner.
- AC2: Exactly the three example opportunities appear for the retail demo, each with impact (point + range), problem, root cause, action, risk, confidence and an expandable calculations section.
- AC3: For every opportunity, recomputing the calculations by hand from the displayed inputs gives the displayed impact (verified by test and by spot-check).
- AC4: With `OPENAI_API_KEY` removed, the app works fully and shows "Standard explanation" text. With it set, AI text is shown and contains no number absent from the facts.
- AC5: Accept → implement (with date) → record two monthly outcomes → Results shows expected vs verified separately, with correct totals and variance.
- AC6: Reject and reopen work. Every transition appears in the activity log.
- AC7: Re-running analysis or re-syncing does not duplicate opportunities or lose status or outcomes.
- AC8: Switching the org to `professional_services` → re-run → the inventory opportunity is "not applicable" (explained), and the others adapt to the profile's labels and thresholds.
- AC9: Data Sources shows the four categories, each marked Simulated, with sync history. A failed sync is shown with its error.
- AC10: No page has a data region without loading, empty and error handling. Lighthouse accessibility ≥ 90 on the dashboard.
- AC11: `npm run build` passes and deploys on the Vercel Hobby plan with only `DB_URL`, Clerk keys and (optional) `OPENAI_API_KEY`.

## Testing plan

- **Unit (Vitest):** money and formatting; every analyzer against golden fixtures, including edge cases (zero spend, missing month, no inventory data, negative margin, single month of history → low confidence); confidence and risk scoring; status state machine; numeric guard; profile schema validation.
- **Store/service (Vitest + PGlite):** schema applies cleanly twice; sync idempotency; run upsert preserving status; org isolation (cross-tenant read and write attempts fail); outcomes totals.
- **E2E (Playwright, local `next start`):** sign-in (Clerk testing token via `@clerk/testing`; if keys are unavailable in CI, a dev-only auth stub that **refuses to start when `VERCEL_ENV=production`**). Covers the dashboard KPIs, opportunity list filters, detail calculations, accept → implement → outcome → Results, reject/reopen, re-sync, settings profile switch, mobile viewport smoke test, and error state (a forced failing run). Screenshots per page.
- **CI:** GitHub Actions running typecheck, lint, unit, store tests (PGlite) and the build. E2E runs on demand.

## Risks / assumptions

- **Vercel Hobby is for personal, non-commercial use** under Vercel's terms. That's fine for an MVP or demo, but a paying-customer launch needs Pro ($20/mo). Flagged, not blocking.
- **Hobby function limits:** a run must finish within the function time limit. The engine is milliseconds; AI calls run in parallel with a ~15 s timeout each and fall back to templates, so a run never fails because of AI.
- **DB_URL provider unknown (assumed Postgres: Neon or Supabase).** Use the pooled connection string, a small pool (`max: 1–3` per lambda) and `prepare: false` for transaction poolers. If it's not Postgres, the persistence section changes.
- **Env vars not loaded in this container.** A new session will load them. Until then local development uses PGlite / a local Postgres and the auth stub, and the real Clerk, DB and OpenAI wiring is verified once the vars are present.
- **Clerk configuration** (allowed origins, production instance, redirect URLs) and adding env vars in the Vercel project are manual steps. They will be listed in the step-10 checklist.
- **Impact estimates are directional.** Each one carries its assumptions and limitations, and the UI says "estimate". Diminishing-returns and volume-loss factors are conservative profile defaults.
- **Seeded patterns.** The demo data is designed to contain the three issues. The engine still detects them by rules and thresholds, not hardcoding (tested by perturbing the data so a finding disappears when the pattern is removed).
- **OpenAI model name:** configurable via `OPENAI_MODEL`, defaulting to the current low-cost model at implementation time.
- **Not in this milestone:** real provider OAuth integrations, CSV upload, team invites and roles UI, billing, notifications, a scheduled cron, `measured` outcomes. The architecture leaves a clear slot for each.
