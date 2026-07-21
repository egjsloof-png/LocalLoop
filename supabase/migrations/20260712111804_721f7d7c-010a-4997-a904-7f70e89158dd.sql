
CREATE TYPE public.waitlist_role AS ENUM ('buur', 'klusser', 'bedrijf');

CREATE TABLE public.waitlist (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  role public.waitlist_role NOT NULL DEFAULT 'buur',
  postcode TEXT,
  source TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT INSERT ON public.waitlist TO anon, authenticated;
GRANT ALL ON public.waitlist TO service_role;

ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

-- Anyone can sign up (insert). No SELECT policy = nobody can read from the app.
CREATE POLICY "Anyone can join waitlist"
  ON public.waitlist
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    AND (postcode IS NULL OR postcode ~ '^[0-9]{4}\s?[A-Za-z]{2}$')
  );
