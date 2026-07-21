
-- Verification enforcement: users must have verified email, phone, AND iDEAL
-- before they can create listings, send messages, or book rentals.

CREATE OR REPLACE FUNCTION public.is_fully_verified(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN auth.users u ON u.id = p.id
    WHERE p.id = _user_id
      AND p.phone_verified_at IS NOT NULL
      AND p.ideal_verified_at IS NOT NULL
      AND u.email_confirmed_at IS NOT NULL
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_fully_verified(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_verified_actor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor uuid := auth.uid();
BEGIN
  -- Skip when there is no auth context (service_role / triggers / seeds).
  IF actor IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_fully_verified(actor) THEN
    RAISE EXCEPTION 'verification_required: verifieer eerst je e-mail, telefoon en iDEAL in je profiel.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_verified_on_listings ON public.listings;
CREATE TRIGGER enforce_verified_on_listings
  BEFORE INSERT ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verified_actor();

DROP TRIGGER IF EXISTS enforce_verified_on_messages ON public.messages;
CREATE TRIGGER enforce_verified_on_messages
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verified_actor();

DROP TRIGGER IF EXISTS enforce_verified_on_conversations ON public.conversations;
CREATE TRIGGER enforce_verified_on_conversations
  BEFORE INSERT ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verified_actor();

DROP TRIGGER IF EXISTS enforce_verified_on_rental_bookings ON public.rental_bookings;
CREATE TRIGGER enforce_verified_on_rental_bookings
  BEFORE INSERT ON public.rental_bookings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verified_actor();
