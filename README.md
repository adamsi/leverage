# Leverage

Leverage shows a small or medium-sized business **where it can grow, keep customers, run better and stop losing money** — with money impact where it can be calculated. It reads your sales, marketing, inventory and finance numbers, runs plain, checkable calculations across them, and turns what it finds into opportunities you can accept, put in place and track against real results.

- Every dollar figure comes from a calculation on your data. You can open any opportunity and check each step by hand.
- AI only writes the explanation. Each number in the AI's text is checked against the calculations; if one doesn't match, a standard explanation is used instead.
- Demo data is always labelled **Simulated** and is never mixed with your own files.
- Estimates and verified results are kept apart everywhere.
- Hebrew is the default language (right-to-left); a switch in every header changes to English. AI explanations are written in both languages.

![Dashboard](docs/screenshots/dashboard.png)

More screenshots are in [`docs/screenshots/`](docs/screenshots) (Hebrew) and [`docs/screenshots/en/`](docs/screenshots/en) (English).

## What's inside

| Page | What it does |
|---|---|
| `/` | Goes to the dashboard when signed in, otherwise to sign-in |
| `/join` | Landing page with the early-access request form. Live only at `leverage-brand.vercel.app`; on the app's address it is closed |
| `/onboarding` | Short questionnaire (presets + free text) that sets up the business profile and how to start: demo data, file upload or Gmail |
| `/dashboard` | Revenue, operating profit, margin, money you could recover, profit bridge, 12-month trend, top opportunities; prints cleanly or saves as a PDF |
| `/opportunities` | All opportunities (money, growth, customers, operations) with filters and a CSV download; each opens to the main message and action, with calculations, assumptions and limitations under "More details" |
| `/results` | Estimated vs verified results for what you've implemented |
| `/data-sources` | A checklist of the four kinds of data (in place, out of date or missing). Upload several CSV/Excel files at once (the kind of data and the columns are recognised automatically, with the months found and any rows the import would replace shown before importing; only files that can't be recognised ask for help), import Gmail attachments, sync sales, stock and costs from Priority ERP (by hand, and automatically every night), demo data, import history |
| `/settings` | Business name, industry profile, currency, AI explanations on/off, team (owner, editors, viewers), download all data, delete the business, reset demo data |
| Assistant (button on every signed-in page) | Ask about your findings, numbers and results in Hebrew or English. Every number it shows comes from the analysis; it can prepare a status change, which happens only after you confirm. Each person has their own conversation |

Built with Next.js (App Router), TypeScript, Tailwind CSS, Clerk (sign-in), Postgres (raw SQL with the `postgres` package) and OpenAI (optional).

## Run it locally

You need Node 22 and a Postgres database (local or hosted).

```bash
npm install
cp .env.example .env.local      # then fill in the values
npm run db:apply                # creates the tables (safe to run again)
npm run dev                     # http://localhost:3000
```

### Environment variables

| Name | Required | What it is |
|---|---|---|
| `DB_URL` | yes | Postgres connection string. On Supabase use the pooled URL (port 6543). |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | yes | Clerk publishable key |
| `CLERK_SECRET_KEY` | yes | Clerk secret key |
| `OPENAI_API_KEY` | no | Turns on AI-written explanations and the chat assistant. Without it, standard explanations are used and the assistant is hidden. |
| `OPENAI_MODEL` | no | Defaults to `gpt-5.4-mini` |
| `NEXT_PUBLIC_GMAIL_ENABLED` | no | Set to `1` once Google OAuth with the Gmail read-only scope is set up in Clerk (see below). Otherwise the Gmail card shows "Setup required". |
| `SECRETS_KEY` | no | Any long random text. Encrypts the Priority logins that businesses save. Without it the Priority card shows "Setup required". Changing it later means every business has to connect again. |
| `CRON_SECRET` | no | Any long random text. Vercel sends it with the nightly call (`vercel.json`) that syncs every connected business from Priority and re-runs its analysis. Without it the nightly sync does not run. |

### Checks

```bash
npm run typecheck
npm run lint
npm test                 # unit tests + service tests (service tests need a Postgres; set TEST_DB_URL, default postgresql://postgres@127.0.0.1:5432/leverage_test)
npm run build
npm run e2e              # Playwright, after `npm run build`; uses real Clerk dev keys and creates/deletes a test user
```

## Deploy to Vercel (free Hobby plan)

1. Import the GitHub repository in Vercel (Framework: Next.js; no other settings needed).
2. Add the environment variables above for Production (and Preview if you use it).
3. Deploy. The build runs `vercel-build`, which applies `db/schema.sql` to `DB_URL` and then builds the app. The schema only creates what's missing, so every deploy is safe.
4. Check `https://<your-app>/api/health` returns `{"ok":true,"db":"ok"}`.

Everything fits the Hobby plan: there are no background jobs or queues. An analysis runs inside the request in well under a second (AI explanations run in parallel with a 15-second limit and fall back to standard text).

Note: Vercel's Hobby plan is for personal, non-commercial use. A paid launch needs the Pro plan.

Environment variables must be enabled for every environment you deploy. If they are set for **Production** only, Preview deployments (pushes to any branch other than `main`) fail within seconds, because the build's first step (`db-apply`) has no `DB_URL`. Either deploy by merging into `main`, or also tick **Preview** for the variables in Vercel (previews then share the production database).

### Clerk (production)

1. In the Clerk dashboard, create a **production instance**, add your domain, and copy the production keys into Vercel.
2. Keep **Email + password** (and optionally Google) enabled under *User & authentication*.
3. Paths: sign-in `/sign-in`, sign-up `/sign-up`, after sign-up `/onboarding`, after sign-in `/dashboard` (the app also sets these itself).

### Gmail attachments (optional)

1. In Google Cloud Console, create an OAuth client (Web application). Add the Clerk redirect URI shown in Clerk → *SSO connections → Google → Use custom credentials*.
2. Enable the **Gmail API** for the project and add the scope `https://www.googleapis.com/auth/gmail.readonly` to the OAuth consent screen (Google requires app verification for this scope before public use; test users work immediately).
3. In Clerk → *SSO connections → Google*: turn on custom credentials, paste the client ID and secret, and add the `gmail.readonly` scope.
4. Set `NEXT_PUBLIC_GMAIL_ENABLED=1` in Vercel and redeploy.

Users then click **Connect Gmail (read-only)** on the Data sources page, pick an email with a CSV/Excel attachment, and import it through the same column-matching and preview steps as a file upload.
