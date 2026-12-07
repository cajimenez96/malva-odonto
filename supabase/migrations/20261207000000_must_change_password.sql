-- MAL-25: accounts created or reset by an administrador carry a temporary password and must
-- choose their own on next login. The flag is guarded like `role`/`is_active`: only an
-- administrador, or the service role / direct DB access (auth.uid() IS NULL), may change it.
ALTER TABLE public.profiles
  ADD COLUMN must_change_password boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role
      OR NEW.is_active IS DISTINCT FROM OLD.is_active
      OR NEW.must_change_password IS DISTINCT FROM OLD.must_change_password)
     AND auth.uid() IS NOT NULL
     AND public.get_my_role() IS DISTINCT FROM 'administrador' THEN
    RAISE EXCEPTION 'only_admin_can_change_role_or_status' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
