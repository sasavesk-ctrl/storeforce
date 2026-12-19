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

-- Organisation (Etappe 2) ----------------------------------------------------------
-- Die Wurzel-Einheit entsteht automatisch mit dem Unternehmen.
create function pg_temp.root() returns uuid language sql as $$
  select id from public.org_units where company_id = '00000000-0000-4000-a000-000000000001' and parent_id is null
$$;

insert into public.level_types (id, company_id, name, sort) values
  ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-a000-000000000001', 'Region', 1),
  ('00000000-0000-4000-e000-000000000002', '00000000-0000-4000-a000-000000000001', 'Team', 2);

-- Regionen
insert into public.org_units (id, company_id, parent_id, level_type_id, name, path) values
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', pg_temp.root(), '00000000-0000-4000-e000-000000000001', 'Region Ost', 'x'),
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000001', pg_temp.root(), '00000000-0000-4000-e000-000000000001', 'Region Mitte', 'x'),
  ('00000000-0000-4000-c000-000000000003', '00000000-0000-4000-a000-000000000001', pg_temp.root(), '00000000-0000-4000-e000-000000000001', 'Region West', 'x');
-- Teams
insert into public.org_units (id, company_id, parent_id, level_type_id, name, path) values
  ('00000000-0000-4000-c000-000000000011', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-e000-000000000002', 'Team Zürich', 'x'),
  ('00000000-0000-4000-c000-000000000012', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-e000-000000000002', 'Team Ostschweiz', 'x'),
  ('00000000-0000-4000-c000-000000000021', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000002', '00000000-0000-4000-e000-000000000002', 'Team Bern', 'x'),
  ('00000000-0000-4000-c000-000000000022', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000002', '00000000-0000-4000-e000-000000000002', 'Team Zentralschweiz', 'x'),
  ('00000000-0000-4000-c000-000000000031', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000003', '00000000-0000-4000-e000-000000000002', 'Team Romandie', 'x');

-- 15 Standorte (frei erfunden)
insert into public.locations (id, company_id, org_unit_id, name, short_code) values
  ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000011', 'Zürich Bahnhofstrasse', 'ZH-BHF'),
  ('00000000-0000-4000-d000-000000000002', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000011', 'Zürich Oerlikon', 'ZH-OER'),
  ('00000000-0000-4000-d000-000000000003', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000011', 'Zürich Altstetten', 'ZH-ALT'),
  ('00000000-0000-4000-d000-000000000004', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000012', 'St. Gallen Marktplatz', 'SG-MKT'),
  ('00000000-0000-4000-d000-000000000005', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000012', 'Frauenfeld', 'TG-FRF'),
  ('00000000-0000-4000-d000-000000000006', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', 'Winterthur Stadt', 'WI-STA'),
  ('00000000-0000-4000-d000-000000000007', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000021', 'Bern Bahnhof', 'BE-BHF'),
  ('00000000-0000-4000-d000-000000000008', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000021', 'Bern Westside', 'BE-WES'),
  ('00000000-0000-4000-d000-000000000009', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000021', 'Biel Zentrum', 'BI-ZEN'),
  ('00000000-0000-4000-d000-000000000010', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000022', 'Luzern Schwanenplatz', 'LU-SCH'),
  ('00000000-0000-4000-d000-000000000011', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000022', 'Zug Metalli', 'ZG-MET'),
  ('00000000-0000-4000-d000-000000000012', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000031', 'Lausanne Flon', 'LS-FLO'),
  ('00000000-0000-4000-d000-000000000013', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000031', 'Genève Rive', 'GE-RIV'),
  ('00000000-0000-4000-d000-000000000014', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000031', 'Fribourg Pérolles', 'FR-PER'),
  ('00000000-0000-4000-d000-000000000015', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000031', 'Neuchâtel Centre', 'NE-CEN');

-- Demo-Konten pro Rolle -------------------------------------------------------------
select pg_temp.seed_user('00000000-0000-4000-b000-000000000004', 'verkaufsleiter@muster-retail.test', 'Verkauf-Demo-2026', 'Vera Verkauf');
select pg_temp.seed_user('00000000-0000-4000-b000-000000000005', 'region-ost@muster-retail.test', 'Region-Demo-2026', 'Rolf Region');
select pg_temp.seed_user('00000000-0000-4000-b000-000000000006', 'shopleiter@muster-retail.test', 'Shop-Demo-2026', 'Sandra Shop');
select pg_temp.seed_user('00000000-0000-4000-b000-000000000007', 'mitarbeiter@muster-retail.test', 'Team-Demo-2026', 'Mia Mitarbeiterin');
select pg_temp.seed_user('00000000-0000-4000-b000-000000000008', 'neu@muster-retail.test', 'Neu-Demo-2026', 'Nico Neu');

insert into public.profiles (id, company_id, full_name, email) values
  ('00000000-0000-4000-b000-000000000004', '00000000-0000-4000-a000-000000000001', 'Vera Verkauf', 'verkaufsleiter@muster-retail.test'),
  ('00000000-0000-4000-b000-000000000005', '00000000-0000-4000-a000-000000000001', 'Rolf Region', 'region-ost@muster-retail.test'),
  ('00000000-0000-4000-b000-000000000006', '00000000-0000-4000-a000-000000000001', 'Sandra Shop', 'shopleiter@muster-retail.test'),
  ('00000000-0000-4000-b000-000000000007', '00000000-0000-4000-a000-000000000001', 'Mia Mitarbeiterin', 'mitarbeiter@muster-retail.test'),
  ('00000000-0000-4000-b000-000000000008', '00000000-0000-4000-a000-000000000001', 'Nico Neu', 'neu@muster-retail.test');

-- Rollen × Knoten
insert into public.role_assignments (company_id, profile_id, role, org_unit_id, location_id) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000002', 'company_admin', pg_temp.root(), null),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000004', 'sales_manager', pg_temp.root(), null),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000005', 'regional_manager', '00000000-0000-4000-c000-000000000001', null),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000006', 'shop_manager', null, '00000000-0000-4000-d000-000000000001'),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000006', 'shop_manager', null, '00000000-0000-4000-d000-000000000002'),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000007', 'shop_employee', null, '00000000-0000-4000-d000-000000000001');
