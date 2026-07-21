
CREATE OR REPLACE FUNCTION public.verification_level(pr public.profiles)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN pr.phone_verified_at IS NOT NULL AND pr.ideal_verified_at IS NOT NULL THEN 'full'
    WHEN pr.ideal_verified_at IS NOT NULL THEN 'ideal'
    WHEN pr.phone_verified_at IS NOT NULL THEN 'phone'
    ELSE 'none'
  END;
$$;
