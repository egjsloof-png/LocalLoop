
-- Dedup ledger for the Stripe webhook: Stripe can redeliver the same event
-- (retries after timeout/non-2xx). Without this, a replay of
-- checkout.session.completed re-extends a boost for free or can resurrect a
-- cancelled rental booking. Server-only (webhook uses the service-role key);
-- no client access is granted.
CREATE TABLE public.processed_stripe_events (
  id text PRIMARY KEY,
  environment text NOT NULL,
  event_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.processed_stripe_events TO service_role;

ALTER TABLE public.processed_stripe_events ENABLE ROW LEVEL SECURITY;
