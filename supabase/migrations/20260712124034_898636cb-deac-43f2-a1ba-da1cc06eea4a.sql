
CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reviewee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body text CHECK (body IS NULL OR length(btrim(body)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reviews_no_self CHECK (reviewer_id <> reviewee_id),
  CONSTRAINT reviews_unique_per_conv UNIQUE (conversation_id, reviewer_id)
);

CREATE INDEX idx_reviews_reviewee ON public.reviews(reviewee_id, created_at DESC);
CREATE INDEX idx_reviews_listing ON public.reviews(listing_id, created_at DESC);

GRANT SELECT ON public.reviews TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reviews zijn publiek zichtbaar" ON public.reviews
  FOR SELECT USING (true);

CREATE POLICY "Deelnemer plaatst review over de andere partij" ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = reviewer_id
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND c.listing_id = reviews.listing_id
        AND (
          (c.buyer_id = auth.uid()  AND c.seller_id = reviewee_id) OR
          (c.seller_id = auth.uid() AND c.buyer_id  = reviewee_id)
        )
    )
  );

CREATE POLICY "Auteur bewerkt eigen recente review" ON public.reviews
  FOR UPDATE TO authenticated
  USING (auth.uid() = reviewer_id AND created_at > now() - interval '30 days')
  WITH CHECK (auth.uid() = reviewer_id);

CREATE POLICY "Auteur verwijdert eigen recente review" ON public.reviews
  FOR DELETE TO authenticated
  USING (auth.uid() = reviewer_id AND created_at > now() - interval '30 days');

CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
