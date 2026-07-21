
-- Profiles: hide sensitive columns from all roles except service_role
REVOKE SELECT (postcode, phone_number, ideal_verification_customer_id, phone_verified_at, ideal_verified_at)
  ON public.profiles FROM anon, authenticated;

-- Owner-only accessor for the full profile row
CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS public.profiles
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.profiles WHERE id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.get_my_profile() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated;

-- Listings: hide the full postcode from all API consumers; postcode_area (PC4) stays public
REVOKE SELECT (postcode) ON public.listings FROM anon, authenticated;
