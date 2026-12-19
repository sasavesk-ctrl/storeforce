-- storeforce – lokale Testdaten (NIE in Staging/Produktion einspielen)
-- Wird bei `supabase db reset` automatisch ausgeführt.
-- Zugangsdaten: siehe supabase/README.md (nur lokal gültig).

-- Demo-Unternehmen (frei erfunden, E52) -----------------------------------------
insert into public.companies (id, name)
values ('00000000-0000-4000-a000-000000000001', 'Muster Retail AG');

-- Testkonten ------------------------------------------------------------------
-- Hilfsfunktion nur für den Seed: legt einen bestätigten E-Mail-Benutzer an.
create function pg_temp.seed_user(p_id uuid, p_email text, p_password text, p_name text)
returns void language plpgsql as $$
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', p_name), now(), now(),
    '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), p_id, p_id::text,
          jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true),
          'email', now(), now(), now());
end $$;

select pg_temp.seed_user('00000000-0000-4000-b000-000000000001', 'plattform@storeforce.test', 'Plattform-Demo-2026', 'Paula Plattform');
select pg_temp.seed_user('00000000-0000-4000-b000-000000000002', 'admin@muster-retail.test', 'Admin-Demo-2026', 'Andrea Admin');

insert into public.profiles (id, company_id, is_platform_admin, full_name, email) values
  ('00000000-0000-4000-b000-000000000001', null, true, 'Paula Plattform', 'plattform@storeforce.test'),
  ('00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000001', false, 'Andrea Admin', 'admin@muster-retail.test');

-- Konto nur für den automatischen Test „Passwort vergessen“ (Passwort wird vom Test geändert)
select pg_temp.seed_user('00000000-0000-4000-b000-000000000003', 'reset@muster-retail.test', 'Reset-Demo-2026', 'Rita Reset');
insert into public.profiles (id, company_id, full_name, email)
values ('00000000-0000-4000-b000-000000000003', '00000000-0000-4000-a000-000000000001', 'Rita Reset', 'reset@muster-retail.test');

-- Rollen (Etappe 1): Andrea Admin ist Company Admin der Muster Retail AG
insert into public.role_assignments (company_id, profile_id, role) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000002', 'company_admin');
