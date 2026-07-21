-- 1) Fuzzy coordinate columns for privacy-safe map display
ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS lat_fuzzy double precision,
  ADD COLUMN IF NOT EXISTS lng_fuzzy double precision;

-- 2) Fuzzing function: snap to ~150m grid + deterministic per-id jitter
--    Lat step 0.00135° ≈ 150m; Lng step 0.00220° ≈ 150m at NL latitudes.
CREATE OR REPLACE FUNCTION public.compute_fuzzy_coords()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  lat_step constant double precision := 0.00135;
  lng_step constant double precision := 0.00220;
  -- Deterministic jitter in [-0.5, 0.5] of one step, based on row id
  jitter_lat double precision;
  jitter_lng double precision;
  seed bigint;
BEGIN
  IF NEW.lat IS NULL OR NEW.lng IS NULL THEN
    NEW.lat_fuzzy := NULL;
    NEW.lng_fuzzy := NULL;
    RETURN NEW;
  END IF;

  -- Turn the uuid into two independent [0,1) floats
  seed := ('x' || substr(replace(NEW.id::text, '-', ''), 1, 12))::bit(48)::bigint;
  jitter_lat := ((seed % 1000)::double precision / 1000.0) - 0.5;
  jitter_lng := (((seed / 1000) % 1000)::double precision / 1000.0) - 0.5;

  NEW.lat_fuzzy := round((NEW.lat / lat_step)) * lat_step + jitter_lat * lat_step;
  NEW.lng_fuzzy := round((NEW.lng / lng_step)) * lng_step + jitter_lng * lng_step;
  RETURN NEW;
END;
$$;

-- 3) Trigger: recompute whenever precise coords change
DROP TRIGGER IF EXISTS listings_fuzzy_coords ON public.listings;
CREATE TRIGGER listings_fuzzy_coords
  BEFORE INSERT OR UPDATE OF lat, lng ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.compute_fuzzy_coords();

-- 4) Backfill existing rows
UPDATE public.listings SET lat = lat WHERE lat IS NOT NULL;

-- 5) Bbox index for fast map queries
CREATE INDEX IF NOT EXISTS listings_fuzzy_bbox_idx
  ON public.listings (lat_fuzzy, lng_fuzzy)
  WHERE status = 'actief';

-- 6) Privacy hardening: revoke direct SELECT on precise coords from anon.
--    Public map queries go through a server function that only projects
--    lat_fuzzy / lng_fuzzy. Authenticated owner reads happen via
--    server functions with explicit column projection.
REVOKE SELECT (lat, lng) ON public.listings FROM anon;