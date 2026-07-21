
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone_number text,
  ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS ideal_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS ideal_verification_customer_id text;

CREATE OR REPLACE FUNCTION public.verification_level(pr public.profiles)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN pr.phone_verified_at IS NOT NULL AND pr.ideal_verified_at IS NOT NULL THEN 'full'
    WHEN pr.ideal_verified_at IS NOT NULL THEN 'ideal'
    WHEN pr.phone_verified_at IS NOT NULL THEN 'phone'
    ELSE 'none'
  END;
$$;

CREATE TABLE IF NOT EXISTS public.phone_verification_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  phone_number text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_phone_codes_user ON public.phone_verification_codes(user_id, created_at DESC);

GRANT INSERT ON public.phone_verification_codes TO authenticated;
GRANT ALL ON public.phone_verification_codes TO service_role;

ALTER TABLE public.phone_verification_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can request their own codes"
  ON public.phone_verification_codes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
-- No SELECT/UPDATE policy on purpose: only service_role reads/updates via server.
