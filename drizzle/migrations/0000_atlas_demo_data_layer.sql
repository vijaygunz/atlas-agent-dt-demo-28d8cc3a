-- Atlas Resourcing demo data layer.
-- NOTE: these tables are intentionally open (demo/pilot data, mock sign-in).
-- Per-role row level security is deliberate FUTURE WORK, not implemented here.

CREATE TABLE public.practitioners (
  id text PRIMARY KEY,
  name text NOT NULL,
  grade text NOT NULL,
  capability text NOT NULL,
  industry text NOT NULL,
  location text NOT NULL,
  skills text[] NOT NULL DEFAULT '{}',
  clearance text NOT NULL,
  on_leave jsonb NOT NULL DEFAULT '[]'::jsonb,
  notice_period boolean NOT NULL DEFAULT false,
  career_coach text NOT NULL,
  practice_manager text NOT NULL
);

CREATE TABLE public.engagements (
  id text PRIMARY KEY,
  name text NOT NULL,
  client text NOT NULL,
  industry text NOT NULL,
  capability text NOT NULL,
  start_date text NOT NULL,
  end_date text NOT NULL,
  sold_margin_pct numeric NOT NULL,
  margin_floor_pct numeric NOT NULL,
  partner text NOT NULL,
  project_manager text NOT NULL,
  client_constraints jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE public.allocations (
  id text PRIMARY KEY,
  practitioner_id text NOT NULL,
  engagement_id text NOT NULL,
  start_week integer NOT NULL,
  end_week integer NOT NULL,
  percent numeric NOT NULL,
  status text NOT NULL,
  hold_expires_at text
);

CREATE TABLE public.opportunities (
  id text PRIMARY KEY,
  name text NOT NULL,
  client text NOT NULL,
  industry text NOT NULL,
  capability text NOT NULL,
  probability_pct numeric NOT NULL,
  expected_start_week integer NOT NULL,
  duration_weeks integer NOT NULL,
  estimated_value_sgd bigint NOT NULL,
  partner text NOT NULL,
  required_roles jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE public.independence_flags (
  id text PRIMARY KEY,
  practitioner_id text NOT NULL,
  client text NOT NULL,
  status text NOT NULL,
  reason text NOT NULL
);

CREATE TABLE public.approvals (
  id text PRIMARY KEY,
  type text NOT NULL,
  subject text NOT NULL,
  proposed_by text NOT NULL,
  rationale text NOT NULL,
  status text NOT NULL,
  decision_rationale text,
  decided_by text,
  created_at text NOT NULL,
  decided_at text
);

CREATE TABLE public.audit_events (
  id text PRIMARY KEY,
  timestamp text NOT NULL,
  agent text NOT NULL,
  action text NOT NULL,
  data_accessed text[] NOT NULL DEFAULT '{}',
  outcome text NOT NULL,
  human_override boolean NOT NULL DEFAULT false
);

CREATE TABLE public.weekly_snapshots (
  week_start text PRIMARY KEY,
  year integer NOT NULL,
  quarter integer NOT NULL,
  month integer NOT NULL,
  month_label text NOT NULL,
  iso_week_label text NOT NULL,
  forecast boolean NOT NULL DEFAULT false,
  utilisation_pct numeric NOT NULL,
  bench_days_total integer NOT NULL,
  chargeability_pct numeric NOT NULL,
  avg_time_to_staff_days numeric NOT NULL,
  pyramid_deviation_pct numeric NOT NULL,
  avg_projected_margin_pct numeric NOT NULL,
  approvals jsonb NOT NULL DEFAULT '{}'::jsonb,
  approvals_count integer NOT NULL DEFAULT 0,
  independence_breaches integer NOT NULL DEFAULT 0
);

-- Session artefacts that have no first-class table: resource requests,
-- soft-hold records, confirmation chains, bench endorsements.
CREATE TABLE public.demo_records (
  id text PRIMARY KEY,
  kind text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.practitioners TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.engagements TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.allocations TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.opportunities TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.independence_flags TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.approvals TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.audit_events TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.weekly_snapshots TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.demo_records TO anon, authenticated;
GRANT ALL ON public.practitioners TO service_role;
GRANT ALL ON public.engagements TO service_role;
GRANT ALL ON public.allocations TO service_role;
GRANT ALL ON public.opportunities TO service_role;
GRANT ALL ON public.independence_flags TO service_role;
GRANT ALL ON public.approvals TO service_role;
GRANT ALL ON public.audit_events TO service_role;
GRANT ALL ON public.weekly_snapshots TO service_role;
GRANT ALL ON public.demo_records TO service_role;

ALTER TABLE public.practitioners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.engagements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.independence_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "demo open access" ON public.practitioners FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo open access" ON public.engagements FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo open access" ON public.allocations FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo open access" ON public.opportunities FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo open access" ON public.independence_flags FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo open access" ON public.approvals FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo open access" ON public.audit_events FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo open access" ON public.weekly_snapshots FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo open access" ON public.demo_records FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Realtime: two-device demo needs approvals and allocations to stream.
ALTER TABLE public.approvals REPLICA IDENTITY FULL;
ALTER TABLE public.allocations REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.approvals;
ALTER PUBLICATION supabase_realtime ADD TABLE public.allocations;