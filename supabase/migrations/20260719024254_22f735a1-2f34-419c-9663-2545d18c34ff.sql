
CREATE OR REPLACE FUNCTION public.is_fully_verified(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN auth.users u ON u.id = p.id
    WHERE p.id = _user_id
      AND p.ideal_verified_at IS NOT NULL
      AND u.email_confirmed_at IS NOT NULL
  );
$function$;
