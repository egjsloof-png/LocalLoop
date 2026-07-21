
-- Rental bookings escrow table
CREATE TABLE public.rental_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE RESTRICT,
  renter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  start_date date NOT NULL,
  end_date date NOT NULL,
  days integer NOT NULL,
  rental_cents integer NOT NULL,
  deposit_cents integer NOT NULL DEFAULT 0,
  service_fee_cents integer NOT NULL DEFAULT 0,
  total_cents integer NOT NULL,
  currency text NOT NULL DEFAULT 'eur',
  status text NOT NULL DEFAULT 'pending_payment',
  pickup_code text NOT NULL,
  environment text NOT NULL DEFAULT 'sandbox',
  stripe_session_id text,
  stripe_payment_intent_id text,
  stripe_charge_id text,
  deposit_refund_id text,
  deposit_refunded_at timestamptz,
  paid_at timestamptz,
  owner_confirmed_pickup_at timestamptz,
  renter_confirmed_pickup_at timestamptz,
  owner_confirmed_return_at timestamptz,
  renter_confirmed_return_at timestamptz,
  payout_status text NOT NULL DEFAULT 'pending',
  dispute_reason text,
  disputed_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_rental_bookings_listing ON public.rental_bookings(listing_id);
CREATE INDEX idx_rental_bookings_renter ON public.rental_bookings(renter_id);
CREATE INDEX idx_rental_bookings_owner ON public.rental_bookings(owner_id);
CREATE INDEX idx_rental_bookings_session ON public.rental_bookings(stripe_session_id);
CREATE INDEX idx_rental_bookings_dates ON public.rental_bookings(listing_id, start_date, end_date);

GRANT SELECT, INSERT, UPDATE ON public.rental_bookings TO authenticated;
GRANT ALL ON public.rental_bookings TO service_role;

ALTER TABLE public.rental_bookings ENABLE ROW LEVEL SECURITY;

-- Renters and owners can view their own bookings
CREATE POLICY "Participants can view own bookings"
  ON public.rental_bookings FOR SELECT
  TO authenticated
  USING (auth.uid() = renter_id OR auth.uid() = owner_id);

-- Renter creates the booking (pending_payment); server function checks listing type/availability
CREATE POLICY "Renter can insert own booking"
  ON public.rental_bookings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = renter_id);

-- Participants can update their own confirmation timestamps; state machine enforced server-side
CREATE POLICY "Participants can update own bookings"
  ON public.rental_bookings FOR UPDATE
  TO authenticated
  USING (auth.uid() = renter_id OR auth.uid() = owner_id)
  WITH CHECK (auth.uid() = renter_id OR auth.uid() = owner_id);

CREATE TRIGGER set_rental_bookings_updated_at
  BEFORE UPDATE ON public.rental_bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
