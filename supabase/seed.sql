-- Dev-only seed: two local test doctors, one secretaria and one administrador (password: malva-dev-1234).
-- Never run against a real project.
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) VALUES
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-00000000000a',
   'authenticated', 'authenticated', 'dra.a@malva.local',
   crypt('malva-dev-1234', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'b0000000-0000-4000-8000-00000000000b',
   'authenticated', 'authenticated', 'dra.b@malva.local',
   crypt('malva-dev-1234', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'c0000000-0000-4000-8000-00000000000c',
   'authenticated', 'authenticated', 'sec@malva.local',
   crypt('malva-dev-1234', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-00000000000d',
   'authenticated', 'authenticated', 'admin@malva.local',
   crypt('malva-dev-1234', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');

INSERT INTO auth.identities (
  provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
) VALUES
  ('a0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000000a',
   '{"sub":"a0000000-0000-4000-8000-00000000000a","email":"dra.a@malva.local","email_verified":true}',
   'email', now(), now(), now()),
  ('b0000000-0000-4000-8000-00000000000b', 'b0000000-0000-4000-8000-00000000000b',
   '{"sub":"b0000000-0000-4000-8000-00000000000b","email":"dra.b@malva.local","email_verified":true}',
   'email', now(), now(), now()),
  ('c0000000-0000-4000-8000-00000000000c', 'c0000000-0000-4000-8000-00000000000c',
   '{"sub":"c0000000-0000-4000-8000-00000000000c","email":"sec@malva.local","email_verified":true}',
   'email', now(), now(), now()),
  ('d0000000-0000-4000-8000-00000000000d', 'd0000000-0000-4000-8000-00000000000d',
   '{"sub":"d0000000-0000-4000-8000-00000000000d","email":"admin@malva.local","email_verified":true}',
   'email', now(), now(), now());

INSERT INTO public.profiles (id, first_name, last_name, role, calendar_color) VALUES
  ('a0000000-0000-4000-8000-00000000000a', 'Dra. A', '(dev)', 'odontologa', '#0ea5e9'),
  ('b0000000-0000-4000-8000-00000000000b', 'Dra. B', '(dev)', 'odontologa', '#a855f7'),
  ('c0000000-0000-4000-8000-00000000000c', 'Secretaría', '(dev)', 'secretaria', '#64748b'),
  ('d0000000-0000-4000-8000-00000000000d', 'Administración', '(dev)', 'administrador', '#64748b');

-- Dra. A works Monday to Friday 09:00-13:00 (weekday 0 = Sunday).
INSERT INTO public.working_hours (profile_id, weekday, start_time, end_time)
SELECT 'a0000000-0000-4000-8000-00000000000a', d, TIME '09:00', TIME '13:00'
FROM generate_series(1, 5) AS d;
