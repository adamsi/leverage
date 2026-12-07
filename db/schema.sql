-- Leverage schema. Only adds what is missing (tables, columns, settings): safe to run on every deploy.
-- All money is stored as integer cents (bigint) in the organization's currency.

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id text NOT NULL UNIQUE,
  email text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  industry_profile text NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  onboarding_answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  ai_enabled boolean NOT NULL DEFAULT true,
  data_mode text NOT NULL DEFAULT 'simulated' CHECK (data_mode IN ('simulated', 'real')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS org_members (
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'owner',
  PRIMARY KEY (org_id, user_id)
);
CREATE INDEX IF NOT EXISTS org_members_user_idx ON org_members(user_id);

-- One source per (org, kind, category). kind: simulated | upload | gmail.
CREATE TABLE IF NOT EXISTS data_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('simulated', 'upload', 'gmail', 'priority')),
  category text NOT NULL CHECK (category IN ('sales', 'marketing', 'inventory', 'finance')),
  is_simulated boolean NOT NULL,
  status text NOT NULL DEFAULT 'idle',
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, kind, category)
);

-- Every sync or file import ends as succeeded or failed with a reason.
CREATE TABLE IF NOT EXISTS sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('running', 'succeeded', 'failed')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  records integer NOT NULL DEFAULT 0,
  file_name text,
  file_hash text,
  error text
);
CREATE INDEX IF NOT EXISTS sync_runs_source_idx ON sync_runs(source_id, started_at DESC);

-- Databases created before the Priority connection: allow the new source kind.
ALTER TABLE data_sources DROP CONSTRAINT IF EXISTS data_sources_kind_check;
ALTER TABLE data_sources ADD CONSTRAINT data_sources_kind_check CHECK (kind IN ('simulated', 'upload', 'gmail', 'priority'));

-- One Priority ERP connection per business. The password or token is stored encrypted (SECRETS_KEY).
CREATE TABLE IF NOT EXISTS priority_connections (
  org_id uuid PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  service_url text NOT NULL,
  username text NOT NULL,
  secret text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sales_facts (
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  month date NOT NULL,
  channel text NOT NULL,
  product_category text NOT NULL,
  order_size text NOT NULL CHECK (order_size IN ('small', 'regular')),
  orders integer NOT NULL,
  gross_revenue bigint NOT NULL,
  discounts bigint NOT NULL,
  returns_amount bigint NOT NULL,
  returned_orders integer NOT NULL,
  cogs bigint NOT NULL,
  shipping_cost bigint NOT NULL,
  shipping_charged bigint NOT NULL,
  new_customers integer NOT NULL
);
CREATE INDEX IF NOT EXISTS sales_facts_org_idx ON sales_facts(org_id, source_id, month);

CREATE TABLE IF NOT EXISTS marketing_facts (
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  month date NOT NULL,
  channel text NOT NULL,
  spend bigint NOT NULL,
  clicks integer NOT NULL,
  attributed_orders integer NOT NULL,
  attributed_revenue bigint NOT NULL,
  new_customers integer NOT NULL
);
CREATE INDEX IF NOT EXISTS marketing_facts_org_idx ON marketing_facts(org_id, source_id, month);

CREATE TABLE IF NOT EXISTS inventory_facts (
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  month date NOT NULL,
  sku text NOT NULL,
  category text NOT NULL,
  on_hand_units integer NOT NULL,
  unit_cost bigint NOT NULL,
  unit_price bigint NOT NULL,
  units_sold integer NOT NULL,
  stockout_days integer NOT NULL,
  purchased_units integer NOT NULL,
  lead_time_days integer NOT NULL
);
CREATE INDEX IF NOT EXISTS inventory_facts_org_idx ON inventory_facts(org_id, source_id, month);

CREATE TABLE IF NOT EXISTS finance_facts (
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  month date NOT NULL,
  category text NOT NULL,
  amount bigint NOT NULL,
  behavior text NOT NULL CHECK (behavior IN ('fixed', 'variable'))
);
CREATE INDEX IF NOT EXISTS finance_facts_org_idx ON finance_facts(org_id, source_id, month);

CREATE TABLE IF NOT EXISTS analysis_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  data_mode text NOT NULL,
  status text NOT NULL CHECK (status IN ('running', 'succeeded', 'failed')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  engine_version text NOT NULL,
  findings_count integer NOT NULL DEFAULT 0,
  result jsonb,
  error text
);
CREATE INDEX IF NOT EXISTS analysis_runs_org_idx ON analysis_runs(org_id, started_at DESC);

-- key = data_mode:analyzer:subject, so a re-run updates in place and simulated
-- and real findings never mix.
CREATE TABLE IF NOT EXISTS opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  key text NOT NULL,
  data_mode text NOT NULL,
  analyzer text NOT NULL,
  impact_monthly bigint NOT NULL,
  impact_low bigint NOT NULL,
  impact_high bigint NOT NULL,
  currency text NOT NULL,
  confidence_score integer NOT NULL,
  confidence_level text NOT NULL,
  risk_level text NOT NULL,
  finding jsonb NOT NULL,
  narrative jsonb NOT NULL,
  narrative_source text NOT NULL CHECK (narrative_source IN ('ai', 'template')),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'accepted', 'rejected', 'implemented')),
  detected boolean NOT NULL DEFAULT true,
  implemented_on date,
  last_run_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, key)
);

CREATE TABLE IF NOT EXISTS opportunity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  opportunity_id uuid NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id),
  from_status text,
  to_status text NOT NULL,
  note text,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS opportunity_events_opp_idx ON opportunity_events(opportunity_id, at DESC);

-- Verified results: what actually happened, entered by the user per month.
CREATE TABLE IF NOT EXISTS outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  opportunity_id uuid NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  month date NOT NULL,
  actual_impact bigint NOT NULL,
  note text,
  recorded_by uuid REFERENCES users(id),
  at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (opportunity_id, month)
);

-- AI explanation cache, keyed by a hash of prompt version + model + finding facts.
CREATE TABLE IF NOT EXISTS narrations (
  finding_hash text PRIMARY KEY,
  model text NOT NULL,
  output jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- The monthly estimate at the moment an opportunity was implemented, so "estimate to date"
-- on the Results page does not move when a later analysis changes the estimate.
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS impact_at_implementation bigint;
UPDATE opportunities SET impact_at_implementation = impact_monthly WHERE status = 'implemented' AND impact_at_implementation IS NULL;

-- People invited to a business by email. They join when they sign in with that (verified) email.
CREATE TABLE IF NOT EXISTS org_invites (
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('editor', 'viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, email)
);
CREATE INDEX IF NOT EXISTS org_invites_email_idx ON org_invites(email);

-- Automatic sync is paused after Priority refuses the login (it locks a user after a few failed logins),
-- until the login is saved again or a sync succeeds.
ALTER TABLE priority_connections ADD COLUMN IF NOT EXISTS sync_paused boolean NOT NULL DEFAULT false;

-- Nightly background work. One row per business per night: the unique key means a night is never done twice.
-- A job moves pending -> syncing -> synced -> analyzing -> succeeded, or ends failed with the reason.
CREATE TABLE IF NOT EXISTS jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('priority_sync')),
  run_on date NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'syncing', 'synced', 'analyzing', 'succeeded', 'failed')),
  records integer NOT NULL DEFAULT 0,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  UNIQUE (org_id, kind, run_on)
);
CREATE INDEX IF NOT EXISTS jobs_org_idx ON jobs(org_id, created_at DESC);

-- The chat assistant's history. It belongs to one person in one business, and to one data mode,
-- so teammates never see each other's chats and demo numbers never sit beside real ones.
CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data_mode text NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_messages_owner_idx ON chat_messages(org_id, user_id, created_at DESC);

-- Early-access requests from the landing page (/join). Not tied to a business. Email or phone, at least one.
CREATE TABLE IF NOT EXISTS access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE,
  phone text,
  locale text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE access_requests ALTER COLUMN email DROP NOT NULL;
ALTER TABLE access_requests DROP COLUMN IF EXISTS name;
ALTER TABLE access_requests DROP COLUMN IF EXISTS company;
ALTER TABLE access_requests DROP COLUMN IF EXISTS website;

-- Second barrier: with row-level security on and no policies, only the app's own database role
-- (the table owner) can read these tables. Public API roles (e.g. Supabase anon) see nothing.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE priority_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE analysis_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE opportunity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE narrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_requests ENABLE ROW LEVEL SECURITY;
