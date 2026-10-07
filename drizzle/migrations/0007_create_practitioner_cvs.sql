CREATE TABLE public.practitioner_cvs (
  practitioner_id text PRIMARY KEY,
  storage_path text NOT NULL,
  filename text NOT NULL,
  content_type text NOT NULL,
  size_bytes integer NOT NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.practitioner_cvs TO service_role;
REVOKE ALL ON public.practitioner_cvs FROM anon, authenticated;
ALTER TABLE public.practitioner_cvs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.practitioner_cvs FORCE ROW LEVEL SECURITY;
COMMENT ON TABLE public.practitioner_cvs IS 'CV file references only (file content lives in the private practitioner-cvs bucket). Accessed solely via server functions.';