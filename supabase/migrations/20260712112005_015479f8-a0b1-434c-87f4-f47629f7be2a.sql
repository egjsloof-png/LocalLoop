-- Enums
CREATE TYPE public.listing_type AS ENUM ('klus', 'verhuur');
CREATE TYPE public.listing_status AS ENUM ('actief', 'gepauzeerd', 'vervuld', 'verwijderd');
CREATE TYPE public.price_unit AS ENUM ('vast', 'per_uur', 'per_dag', 'per_week', 'bieden');

-- Categories
CREATE TABLE public.listing_categories (
  id text PRIMARY KEY,
  label text NOT NULL,
  icon text,
  sort_order int NOT NULL DEFAULT 0
);
GRANT SELECT ON public.listing_categories TO anon, authenticated;
GRANT ALL ON public.listing_categories TO service_role;
ALTER TABLE public.listing_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Categorieën zijn publiek leesbaar" ON public.listing_categories FOR SELECT USING (true);

INSERT INTO public.listing_categories (id, label, icon, sort_order) VALUES
  ('tuin', 'Tuin & buiten', 'leaf', 10),
  ('klussen', 'Klussen in huis', 'wrench', 20),
  ('boodschappen', 'Boodschappen & hulp', 'basket', 30),
  ('gereedschap', 'Gereedschap', 'hammer', 40),
  ('vervoer', 'Vervoer & aanhanger', 'truck', 50),
  ('feest', 'Feest & evenement', 'sparkles', 60),
  ('kinderen', 'Kinderen & oppas', 'child', 70),
  ('dieren', 'Dieren & oppas', 'paw', 80);

-- Listings
CREATE TABLE public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  type public.listing_type NOT NULL,
  category_id text NOT NULL REFERENCES public.listing_categories(id),
  title text NOT NULL,
  description text NOT NULL,
  price_cents int,
  price_unit public.price_unit NOT NULL DEFAULT 'bieden',
  postcode text NOT NULL,
  neighborhood text,
  lat double precision,
  lng double precision,
  images text[] NOT NULL DEFAULT '{}',
  status public.listing_status NOT NULL DEFAULT 'actief',
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT postcode_format CHECK (postcode ~ '^[0-9]{4}\s?[A-Za-z]{2}$'),
  CONSTRAINT title_length CHECK (char_length(title) BETWEEN 3 AND 120),
  CONSTRAINT description_length CHECK (char_length(description) BETWEEN 10 AND 4000)
);

GRANT SELECT ON public.listings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.listings TO authenticated;
GRANT ALL ON public.listings TO service_role;

ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Actieve advertenties zijn publiek zichtbaar"
  ON public.listings FOR SELECT
  USING (status = 'actief');

CREATE POLICY "Eigenaar ziet eigen advertenties in elke status"
  ON public.listings FOR SELECT TO authenticated
  USING (auth.uid() = owner_id);

CREATE POLICY "Ingelogd kan advertentie plaatsen"
  ON public.listings FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = owner_id AND is_demo = false);

CREATE POLICY "Eigenaar mag eigen advertentie wijzigen"
  ON public.listings FOR UPDATE TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Eigenaar mag eigen advertentie verwijderen"
  ON public.listings FOR DELETE TO authenticated
  USING (auth.uid() = owner_id);

CREATE INDEX listings_status_created_idx ON public.listings (status, created_at DESC);
CREATE INDEX listings_type_status_idx ON public.listings (type, status);
CREATE INDEX listings_category_idx ON public.listings (category_id);
CREATE INDEX listings_postcode_idx ON public.listings (postcode);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER listings_set_updated_at
BEFORE UPDATE ON public.listings
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Demo seed (Bodegraven, postcodes 2411/2412)
INSERT INTO public.listings (type, category_id, title, description, price_cents, price_unit, postcode, neighborhood, lat, lng, is_demo) VALUES
  ('klus', 'tuin', 'Heg snoeien in achtertuin', 'Onze beukenhaag (ca. 12 meter) is toe aan een snoeibeurt. Gereedschap aanwezig. Liefst een zaterdag.', 4000, 'vast', '2411 AB', 'Centrum', 52.0838, 4.7481, true),
  ('klus', 'klussen', 'IKEA PAX kast opbouwen', 'Twee kasten van 2m staan in dozen in de woonkamer. Wie helpt me een avond?', 2500, 'per_uur', '2411 CD', 'Broekvelden', 52.0801, 4.7523, true),
  ('klus', 'boodschappen', 'Wekelijkse boodschappen voor buurvrouw (82)', 'Mijn moeder woont alleen en zoekt iemand die elke vrijdag ochtend boodschappen doet bij de AH.', 1500, 'per_uur', '2412 PA', 'Weideveld', 52.0762, 4.7398, true),
  ('verhuur', 'gereedschap', 'Bosch accuboormachine + koffer', 'Complete set met accu, lader en bitjes. Nauwelijks gebruikt.', 500, 'per_dag', '2411 EF', 'Centrum', 52.0845, 4.7472, true),
  ('verhuur', 'vervoer', 'Kleine aanhanger (750kg ongeremd)', 'Ideaal voor tuinafval of een verhuisje. Trekhaakstekker 7-polig.', 1500, 'per_dag', '2411 GH', 'Broekvelden', 52.0812, 4.7501, true),
  ('verhuur', 'feest', 'Statafels (set van 4) + rokken', 'Perfect voor een tuinfeest of borrel. Wit gerokt.', 2000, 'per_dag', '2412 BC', 'Weideveld', 52.0771, 4.7412, true),
  ('klus', 'tuin', 'Grasmaaien voorkant (± 40 m²)', 'Elke twee weken, doorlopende afspraak mogelijk.', 1200, 'per_uur', '2412 DE', 'Weideveld', 52.0755, 4.7385, true),
  ('verhuur', 'gereedschap', 'Hogedrukreiniger Kärcher K5', 'Voor terras, gevel of auto. Inclusief slangen.', 1000, 'per_dag', '2411 JK', 'Centrum', 52.0827, 4.7465, true),
  ('klus', 'dieren', 'Hondenuitlater gezocht (2x per week)', 'Vrolijke labrador van 4. Woensdag en vrijdag rond 12u.', 1000, 'per_uur', '2411 LM', 'Broekvelden', 52.0819, 4.7534, true),
  ('verhuur', 'kinderen', 'Kinderfietsjes maat 16" en 20"', 'Voor logés of tijdelijk gebruik. Goede staat.', 700, 'per_week', '2412 FG', 'Weideveld', 52.0748, 4.7402, true),
  ('klus', 'klussen', 'Lamp ophangen in trapgat', 'Hoge trap, ik durf niet zelf. 30 minuten werk voor iemand met ladder.', 3500, 'vast', '2411 NP', 'Centrum', 52.0851, 4.7458, true),
  ('verhuur', 'feest', 'Bierbank-set (2 banken + tafel)', 'Klassieke Beierse set. Klapbaar, past in stationwagen.', 1200, 'per_dag', '2411 QR', 'Broekvelden', 52.0808, 4.7515, true);
