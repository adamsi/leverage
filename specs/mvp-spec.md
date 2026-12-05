# Spec — Leverage MVP (working spec, deleted at the end of /implement)

Source: plan-to-implement.md (approved; "Approved changes" section wins).

## Decisions taken while implementing
- Next.js 16.5 App Router, `cacheComponents` off (every app page is per-user dynamic).
- Postgres via `postgres` (raw SQL, camelCase transform, `prepare:false`). Schema in `db/schema.sql`, applied by `scripts/db-apply.ts` in `vercel-build`.
- Tests: Vitest unit tests (engine, guard, templates, status machine, results, import) + service tests against a real local Postgres (`TEST_DB_URL`). PGlite dropped: postgres.js needs TCP and a local/CI Postgres is simpler.
- Charts: hand-written SVG components (4 small charts) instead of Recharts.
- No Radix/shadcn; a tiny set of own components.
- Integrations: simulated generator, file upload (CSV/XLSX), Gmail attachments. "Coming soon" providers are a display list only.
- Gmail is gated by `NEXT_PUBLIC_GMAIL_ENABLED=1` (needs custom Google OAuth credentials in Clerk); otherwise the card says "Setup required".
- Opportunity key = `data_mode:analyzer:subject`, so simulated and real findings never mix.

## Pages
`/` landing · `/sign-in` · `/sign-up` · `/onboarding` · `/dashboard` · `/opportunities` · `/opportunities/[id]` · `/data-sources` · `/results` · `/settings` · `/api/health` · `/api/templates/[category]`

## Acceptance
AC1–AC11 of the plan, plus: onboarding questionnaire (presets + free text), CSV/XLSX import with mapping/preview/errors, Gmail card, landing page, screenshots in docs/screenshots.
