
-- Probleemrapportage: buren kunnen een advertentie of gebruiker melden bij
-- een admin/moderator. Er was tot nu toe geen enkele manier om misbruik te
-- signaleren behalve rechtstreeks mailen.
CREATE TYPE public.report_target_type AS ENUM ('listing', 'user');
CREATE TYPE public.report_status AS ENUM ('open', 'in_behandeling', 'afgehandeld', 'afgewezen');

CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type public.report_target_type NOT NULL,
  listing_id uuid REFERENCES public.listings(id) ON DELETE CASCADE,
  reported_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 200),
  details text CHECK (details IS NULL OR length(btrim(details)) <= 2000),
  status public.report_status NOT NULL DEFAULT 'open',
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reports_no_self_report CHECK (reported_user_id IS NULL OR reported_user_id <> reporter_id),
  CONSTRAINT reports_target_ref CHECK (
    (target_type = 'listing' AND listing_id IS NOT NULL) OR
    (target_type = 'user' AND reported_user_id IS NOT NULL)
  )
);

CREATE INDEX idx_reports_status ON public.reports (status, created_at DESC);
CREATE INDEX idx_reports_reporter ON public.reports (reporter_id, created_at DESC);

-- Only the reporter can read their own reports through the API; admins/
-- moderators read everything server-side with the service-role key
-- (see src/lib/admin.functions.ts), so no cross-user SELECT policy exists.
GRANT SELECT, INSERT ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Melder ziet eigen meldingen" ON public.reports
  FOR SELECT TO authenticated
  USING (auth.uid() = reporter_id);

CREATE POLICY "Ingelogde gebruiker maakt melding" ON public.reports
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

CREATE TRIGGER trg_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
