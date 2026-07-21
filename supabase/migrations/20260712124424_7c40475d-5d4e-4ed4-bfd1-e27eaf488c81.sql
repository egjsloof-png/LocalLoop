
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text,
  link text,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_created_idx ON public.notifications (user_id, created_at DESC);
CREATE INDEX notifications_user_unread_idx ON public.notifications (user_id) WHERE read_at IS NULL;

GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own notifications"
  ON public.notifications FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users update own notifications"
  ON public.notifications FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own notifications"
  ON public.notifications FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- Trigger: nieuwe berichten -> notificatie voor ontvanger
CREATE OR REPLACE FUNCTION public.notify_on_new_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recipient uuid;
  v_sender_name text;
  v_listing_title text;
  v_preview text;
BEGIN
  SELECT
    CASE WHEN c.buyer_id = NEW.sender_id THEN c.seller_id ELSE c.buyer_id END,
    l.title
  INTO v_recipient, v_listing_title
  FROM public.conversations c
  JOIN public.listings l ON l.id = c.listing_id
  WHERE c.id = NEW.conversation_id;

  IF v_recipient IS NULL OR v_recipient = NEW.sender_id THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(display_name, 'Iemand') INTO v_sender_name
  FROM public.profiles WHERE id = NEW.sender_id;

  v_preview := left(coalesce(NEW.body, ''), 140);

  INSERT INTO public.notifications (user_id, type, title, body, link, data)
  VALUES (
    v_recipient,
    'new_message',
    v_sender_name || ' stuurde een bericht',
    CASE WHEN v_listing_title IS NOT NULL THEN 'Over: ' || v_listing_title || E'\n' || v_preview ELSE v_preview END,
    '/berichten/' || NEW.conversation_id::text,
    jsonb_build_object('conversation_id', NEW.conversation_id, 'sender_id', NEW.sender_id)
  );

  RETURN NEW;
END; $$;

CREATE TRIGGER trg_notify_on_new_message
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_new_message();

-- Trigger: nieuwe reviews -> notificatie voor ontvanger van de review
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
  IF NEW.subject_id = NEW.author_id THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(display_name, 'Iemand') INTO v_author_name
  FROM public.profiles WHERE id = NEW.author_id;

  SELECT listing_id INTO v_listing_id
  FROM public.conversations WHERE id = NEW.conversation_id;

  INSERT INTO public.notifications (user_id, type, title, body, link, data)
  VALUES (
    NEW.subject_id,
    'new_review',
    v_author_name || ' liet een review achter',
    COALESCE(left(NEW.body, 160), NEW.rating || ' sterren'),
    CASE WHEN v_listing_id IS NOT NULL THEN '/advertentie/' || v_listing_id::text ELSE '/profiel' END,
    jsonb_build_object('review_id', NEW.id, 'rating', NEW.rating)
  );

  RETURN NEW;
END; $$;

CREATE TRIGGER trg_notify_on_new_review
  AFTER INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_new_review();
