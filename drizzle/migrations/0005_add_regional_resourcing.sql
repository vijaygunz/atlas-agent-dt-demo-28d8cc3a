ALTER TABLE public.practitioners
  ADD COLUMN country text NOT NULL DEFAULT 'Singapore';

ALTER TABLE public.engagements
  ADD COLUMN country text NOT NULL DEFAULT 'Singapore';

ALTER TABLE public.opportunities
  ADD COLUMN country text NOT NULL DEFAULT 'Singapore';

CREATE TABLE public.cross_border_secondments (
  id text PRIMARY KEY,
  practitioner_id text NOT NULL,
  from_country text NOT NULL,
  to_country text NOT NULL,
  start_week integer NOT NULL CHECK (start_week >= 0),
  end_week integer NOT NULL CHECK (end_week >= start_week),
  status text NOT NULL CHECK (status IN ('proposed', 'approved', 'rejected')),
  CHECK (from_country <> to_country)
);

GRANT ALL ON public.cross_border_secondments TO service_role;
ALTER TABLE public.cross_border_secondments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cross_border_secondments FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.cross_border_secondments FROM anon, authenticated;

CREATE INDEX cross_border_secondments_status_idx
  ON public.cross_border_secondments (status);
CREATE INDEX cross_border_secondments_practitioner_idx
  ON public.cross_border_secondments (practitioner_id);