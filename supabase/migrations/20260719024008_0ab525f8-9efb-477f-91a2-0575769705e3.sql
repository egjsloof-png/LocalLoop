
-- 1. Listings: hide precise coords + full postcode from anon/authenticated
REVOKE SELECT (lat, lng, postcode) ON public.listings FROM anon, authenticated;

-- 2. Profiles: hide sensitive columns from other users
REVOKE SELECT (phone_number, postcode, ideal_verification_customer_id) ON public.profiles FROM anon, authenticated;

-- 3. SECURITY DEFINER functions: revoke public/anon exec; keep only what's needed
REVOKE ALL ON FUNCTION public.get_my_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated;

REVOKE ALL ON FUNCTION public.is_fully_verified(uuid) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.enforce_verified_actor() FROM PUBLIC, anon, authenticated;
