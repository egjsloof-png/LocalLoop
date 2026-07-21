
-- Boost fields on listings
ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS is_urgent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS urgent_until timestamptz,
  ADD COLUMN IF NOT EXISTS urgent_paid_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_listings_urgent ON public.listings(is_urgent, urgent_until DESC);

-- Boost payments
CREATE TABLE IF NOT EXISTS public.boost_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  stripe_session_id text UNIQUE,
  stripe_payment_intent_id text,
  amount_cents integer NOT NULL DEFAULT 250,
  currency text NOT NULL DEFAULT 'eur',
  status text NOT NULL DEFAULT 'pending',
  environment text NOT NULL DEFAULT 'sandbox',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_boost_payments_user ON public.boost_payments(user_id);
CREATE INDEX IF NOT EXISTS idx_boost_payments_listing ON public.boost_payments(listing_id);

GRANT SELECT ON public.boost_payments TO authenticated;
GRANT ALL ON public.boost_payments TO service_role;

ALTER TABLE public.boost_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own boost payments"
  ON public.boost_payments FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Service role manages boost payments"
  ON public.boost_payments FOR ALL
  TO service_role
  USING (true) WITH CHECK (true);

CREATE TRIGGER trg_boost_payments_updated_at
  BEFORE UPDATE ON public.boost_payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
