
-- Anti-spam rate limiting. Until now nothing stopped a user (or a script
-- with a stolen/valid session) from posting an unlimited number of listings,
-- messages, reports, or advertising inquiries in a tight loop — RLS only
-- checked ownership, never frequency. These BEFORE INSERT triggers enforce
-- a hard cap server-side (in the database itself), so it can't be bypassed
-- by calling the API directly instead of going through the UI.

CREATE OR REPLACE FUNCTION public.enforce_listing_rate_limit()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  recent_count int;
BEGIN
  SELECT count(*) INTO recent_count
  FROM public.listings
  WHERE owner_id = NEW.owner_id
    AND created_at > now() - interval '1 hour';
  IF recent_count >= 5 THEN
    RAISE EXCEPTION 'Je hebt het afgelopen uur al 5 advertenties geplaatst. Wacht even voor je er nog een plaatst.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_listings_rate_limit
  BEFORE INSERT ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_listing_rate_limit();

CREATE OR REPLACE FUNCTION public.enforce_message_rate_limit()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  recent_count int;
BEGIN
  SELECT count(*) INTO recent_count
  FROM public.messages
  WHERE sender_id = NEW.sender_id
    AND created_at > now() - interval '5 minutes';
  IF recent_count >= 30 THEN
    RAISE EXCEPTION 'Je verstuurt berichten te snel achter elkaar. Wacht een paar minuten en probeer het opnieuw.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_messages_rate_limit
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_message_rate_limit();

CREATE OR REPLACE FUNCTION public.enforce_report_rate_limit()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  recent_count int;
BEGIN
  SELECT count(*) INTO recent_count
  FROM public.reports
  WHERE reporter_id = NEW.reporter_id
    AND created_at > now() - interval '1 day';
  IF recent_count >= 10 THEN
    RAISE EXCEPTION 'Je hebt het afgelopen etmaal al veel meldingen gemaakt. Probeer het morgen opnieuw.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_reports_rate_limit
  BEFORE INSERT ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.enforce_report_rate_limit();

-- Ad inquiries can come from anonymous visitors (no stable user id), so the
-- limit keys on the submitted e-mail address instead.
CREATE OR REPLACE FUNCTION public.enforce_ad_inquiry_rate_limit()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  recent_count int;
BEGIN
  SELECT count(*) INTO recent_count
  FROM public.ad_inquiries
  WHERE lower(email) = lower(NEW.email)
    AND created_at > now() - interval '1 day';
  IF recent_count >= 3 THEN
    RAISE EXCEPTION 'Er zijn al meerdere aanvragen binnengekomen met dit e-mailadres. We nemen contact op, of probeer het morgen opnieuw.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_ad_inquiries_rate_limit
  BEFORE INSERT ON public.ad_inquiries
  FOR EACH ROW EXECUTE FUNCTION public.enforce_ad_inquiry_rate_limit();
