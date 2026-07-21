
-- Fix: notify_on_new_review() referenced NEW.subject_id / NEW.author_id, but the
-- reviews table's actual columns are reviewee_id / reviewer_id. Every review
-- insert fired this AFTER INSERT trigger and crashed on "record has no field".
CREATE OR REPLACE FUNCTION public.notify_on_new_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_author_name text;
  v_listing_id uuid;
BEGIN
  IF NEW.reviewee_id = NEW.reviewer_id THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(display_name, 'Iemand') INTO v_author_name
  FROM public.profiles WHERE id = NEW.reviewer_id;

  SELECT listing_id INTO v_listing_id
  FROM public.conversations WHERE id = NEW.conversation_id;

  INSERT INTO public.notifications (user_id, type, title, body, link, data)
  VALUES (
    NEW.reviewee_id,
    'new_review',
    v_author_name || ' liet een review achter',
    COALESCE(left(NEW.body, 160), NEW.rating || ' sterren'),
    CASE WHEN v_listing_id IS NOT NULL THEN '/advertentie/' || v_listing_id::text ELSE '/profiel' END,
    jsonb_build_object('review_id', NEW.id, 'rating', NEW.rating)
  );

  RETURN NEW;
END; $$;
