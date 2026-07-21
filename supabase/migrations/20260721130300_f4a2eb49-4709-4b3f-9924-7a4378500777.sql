
-- Bootstrap the first admin. The app_role/user_roles system existed but was
-- fully dormant (nobody had the 'admin' role and no UI used it). Grant it to
-- the account operating LocalLoop so the new /admin dashboard has someone
-- who can access it.
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'egj.sloof@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;
