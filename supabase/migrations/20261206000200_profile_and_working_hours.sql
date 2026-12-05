-- MAL-19: own profile (first/last name, phone, avatar) and weekly working hours.

-- 1. Profile columns. full_name becomes GENERATED from first_name + last_name so every
--    existing read (agenda, billing, evolutions...) keeps working and nothing can write it.
ALTER TABLE public.profiles
  ADD COLUMN first_name TEXT,
  ADD COLUMN last_name TEXT,
  ADD COLUMN phone TEXT,
  ADD COLUMN avatar_url TEXT;

-- Backfill: first word = first name, the rest = last name.
UPDATE public.profiles
SET first_name = COALESCE(NULLIF(split_part(btrim(full_name), ' ', 1), ''), '-'),
    last_name = btrim(substr(btrim(full_name), length(split_part(btrim(full_name), ' ', 1)) + 1));

ALTER TABLE public.profiles
  ALTER COLUMN first_name SET NOT NULL,
  ALTER COLUMN last_name SET NOT NULL,
  ADD CONSTRAINT chk_profiles_first_name_len CHECK (char_length(first_name) BETWEEN 1 AND 60),
  ADD CONSTRAINT chk_profiles_last_name_len CHECK (char_length(last_name) <= 60),
  ADD CONSTRAINT chk_profiles_phone_len CHECK (phone IS NULL OR char_length(phone) <= 30),
  ADD CONSTRAINT chk_profiles_avatar_len CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 500);

-- No view, function or policy depends on full_name (checked), so drop and re-add it.
ALTER TABLE public.profiles DROP COLUMN full_name;
ALTER TABLE public.profiles
  ADD COLUMN full_name TEXT GENERATED ALWAYS AS (btrim(first_name || ' ' || last_name)) STORED;

-- 2. Each user may update only their own row. role / is_active stay admin-only through
--    the existing trigger; the guard now also freezes id and created_at.
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND public.get_my_role() IS DISTINCT FROM 'administrador' THEN
    IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'only_admin_can_change_role_or_status' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF auth.uid() IS NOT NULL
     AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
    RAISE EXCEPTION 'immutable_profile_columns' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- 3. Weekly working hours (0 = Sunday ... 6 = Saturday). Several ranges per day allowed.
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

CREATE TABLE public.working_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  CONSTRAINT chk_working_hours_range CHECK (start_time < end_time),
  CONSTRAINT uq_working_hours UNIQUE (profile_id, weekday, start_time),
  -- No overlapping ranges for the same user and weekday.
  CONSTRAINT ex_working_hours_no_overlap EXCLUDE USING gist (
    profile_id WITH =,
    weekday WITH =,
    tsrange(DATE '2000-01-01' + start_time, DATE '2000-01-01' + end_time) WITH &&
  )
);

CREATE INDEX idx_working_hours_profile ON public.working_hours (profile_id, weekday);

ALTER TABLE public.working_hours ENABLE ROW LEVEL SECURITY;

-- Hours are not clinical data: any signed-in user (agenda users and the administrador) reads them.
CREATE POLICY "working_hours_select_authenticated" ON public.working_hours
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "working_hours_write_own" ON public.working_hours
  FOR ALL TO authenticated
  USING (profile_id = auth.uid())
  WITH CHECK (profile_id = auth.uid());

-- 4. Atomic "replace my weekly schedule". SECURITY INVOKER: RLS still applies, and the
--    rows always belong to auth.uid() (never taken from the input).
CREATE OR REPLACE FUNCTION public.replace_my_working_hours(p_slots JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.working_hours WHERE profile_id = auth.uid();

  INSERT INTO public.working_hours (profile_id, weekday, start_time, end_time)
  SELECT auth.uid(), s.weekday, s.start_time, s.end_time
  FROM jsonb_to_recordset(COALESCE(p_slots, '[]'::jsonb))
    AS s(weekday SMALLINT, start_time TIME, end_time TIME);
END;
$$;

REVOKE ALL ON FUNCTION public.replace_my_working_hours(JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.replace_my_working_hours(JSONB) FROM anon;
GRANT EXECUTE ON FUNCTION public.replace_my_working_hours(JSONB) TO authenticated;
