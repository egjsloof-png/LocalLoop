
-- Advertentie-aanvragen: bedrijven die willen adverteren op LocalLoop konden
-- tot nu toe alleen mailen. Publiek formulier (ook voor uitgelogde bezoekers)
-- dat in een tabel landt die alleen admins kunnen inzien.
CREATE TYPE public.ad_inquiry_status AS ENUM ('nieuw', 'in_behandeling', 'afgerond', 'afgewezen');

CREATE TABLE public.ad_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL CHECK (length(btrim(company_name)) BETWEEN 2 AND 150),
  contact_name text NOT NULL CHECK (length(btrim(contact_name)) BETWEEN 2 AND 150),
  email text NOT NULL CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text CHECK (phone IS NULL OR length(btrim(phone)) BETWEEN 6 AND 20),
  message text NOT NULL CHECK (length(btrim(message)) BETWEEN 10 AND 3000),
  submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status public.ad_inquiry_status NOT NULL DEFAULT 'nieuw',
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_ad_inquiries_status ON public.ad_inquiries (status, created_at DESC);

-- Anyone (including anonymous visitors) may submit an inquiry, but nobody
-- can read them back through the API — only the service-role key used by
-- src/lib/admin.functions.ts can, so no SELECT policy is defined here.
GRANT INSERT ON public.ad_inquiries TO anon, authenticated;
GRANT ALL ON public.ad_inquiries TO service_role;

ALTER TABLE public.ad_inquiries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Iedereen mag een advertentie-aanvraag indienen" ON public.ad_inquiries
  FOR INSERT TO anon, authenticated
  WITH CHECK (submitted_by IS NULL OR submitted_by = auth.uid());

CREATE TRIGGER trg_ad_inquiries_updated_at
  BEFORE UPDATE ON public.ad_inquiries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
