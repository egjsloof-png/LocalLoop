
-- Fix: restrict profile browsing to signed-in users
DROP POLICY IF EXISTS "Profielen zijn publiek zichtbaar" ON public.profiles;
CREATE POLICY "Ingelogde gebruikers kunnen profielen bekijken"
  ON public.profiles FOR SELECT TO authenticated USING (true);

-- Fix: revoke EXECUTE on SECURITY DEFINER has_role from app roles.
-- (Trigger functions handle_new_user / notify_on_new_message / notify_on_new_review
--  are invoked by triggers and already have no EXECUTE grant to anon/authenticated.)
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated;

-- Fix: hide full postcode from anonymous browsing of listings (defense-in-depth).
-- Add a generated 4-digit postcode area column that is safe for public reads.
ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS postcode_area text
  GENERATED ALWAYS AS (substring(replace(upper(postcode), ' ', ''), 1, 4)) STORED;

-- Re-scope column grants: anon may only read the truncated postcode_area.
REVOKE SELECT (postcode) ON public.listings FROM anon;
GRANT SELECT (postcode_area) ON public.listings TO anon, authenticated;
GRANT SELECT (postcode) ON public.listings TO authenticated;
