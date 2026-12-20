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
insert into public.locations (id, company_id, org_unit_id, name, short_code, canton, street, postal_code, city) values
  ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000011', 'Zürich Bahnhofstrasse', 'ZH-BHF', 'ZH', 'Bahnhofstrasse 41', '8001', 'Zürich'),
  ('00000000-0000-4000-d000-000000000002', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000011', 'Zürich Oerlikon', 'ZH-OER', 'ZH', 'Schaffhauserstrasse 355', '8050', 'Zürich'),
  ('00000000-0000-4000-d000-000000000003', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000011', 'Zürich Altstetten', 'ZH-ALT', 'ZH', 'Badenerstrasse 571', '8048', 'Zürich'),
  ('00000000-0000-4000-d000-000000000004', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000012', 'St. Gallen Marktplatz', 'SG-MKT', 'SG', 'Marktplatz 12', '9000', 'St. Gallen'),
  ('00000000-0000-4000-d000-000000000005', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000012', 'Frauenfeld', 'TG-FRF', 'TG', 'Zürcherstrasse 180', '8500', 'Frauenfeld'),
  ('00000000-0000-4000-d000-000000000006', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', 'Winterthur Stadt', 'WI-STA', 'ZH', 'Marktgasse 30', '8400', 'Winterthur'),
  ('00000000-0000-4000-d000-000000000007', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000021', 'Bern Bahnhof', 'BE-BHF', 'BE', 'Bahnhofplatz 10', '3011', 'Bern'),
  ('00000000-0000-4000-d000-000000000008', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000021', 'Bern Westside', 'BE-WES', 'BE', 'Riedbachstrasse 100', '3027', 'Bern'),
  ('00000000-0000-4000-d000-000000000009', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000021', 'Biel Zentrum', 'BI-ZEN', 'BE', 'Nidaugasse 50', '2502', 'Biel/Bienne'),
  ('00000000-0000-4000-d000-000000000010', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000022', 'Luzern Schwanenplatz', 'LU-SCH', 'LU', 'Schwanenplatz 5', '6004', 'Luzern'),
  ('00000000-0000-4000-d000-000000000011', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000022', 'Zug Metalli', 'ZG-MET', 'ZG', 'Industriestrasse 15', '6300', 'Zug'),
  ('00000000-0000-4000-d000-000000000012', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000031', 'Lausanne Flon', 'LS-FLO', 'VD', 'Place de l''Europe 8', '1003', 'Lausanne'),
  ('00000000-0000-4000-d000-000000000013', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000031', 'Genève Rive', 'GE-RIV', 'GE', 'Rue de Rive 20', '1204', 'Genève'),
  ('00000000-0000-4000-d000-000000000014', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000031', 'Fribourg Pérolles', 'FR-PER', 'FR', 'Boulevard de Pérolles 25', '1700', 'Fribourg'),
  ('00000000-0000-4000-d000-000000000015', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000031', 'Neuchâtel Centre', 'NE-CEN', 'NE', 'Rue du Seyon 10', '2000', 'Neuchâtel');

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
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000006', 'shop_manager', null, '00000000-0000-4000-d000-000000000002');
-- Shop-Mitarbeiter ergibt sich ab Etappe 3 aus der Verankerung (E66), siehe unten.

-- Mitarbeiter (Etappe 3, frei erfunden) -------------------------------------------------
-- Konto eines ausgetretenen Mitarbeiters: Login ist gesperrt (E69)
select pg_temp.seed_user('00000000-0000-4000-b000-000000000009', 'ausgetreten@muster-retail.test', 'Weg-Demo-2026', 'Otto Ausgetreten');
insert into public.profiles (id, company_id, full_name, email) values
  ('00000000-0000-4000-b000-000000000009', '00000000-0000-4000-a000-000000000001', 'Otto Ausgetreten', 'ausgetreten@muster-retail.test');

-- Mitarbeiter mit Demo-Konto. Admin, Verkaufsleiter und Regionalleiter bleiben „nur Konto“ (E67).
insert into public.employees (id, company_id, profile_id, first_name, last_name, personnel_number, email, entry_date, exit_date, location_id, org_unit_id) values
  ('00000000-0000-4000-f000-000000000901', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000006', 'Sandra', 'Shop', 'P0901', 'shopleiter@muster-retail.test', '2019-04-01', null, '00000000-0000-4000-d000-000000000001', null),
  ('00000000-0000-4000-f000-000000000902', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000007', 'Mia', 'Mitarbeiterin', 'P0902', 'mitarbeiter@muster-retail.test', '2022-08-15', null, '00000000-0000-4000-d000-000000000001', null),
  ('00000000-0000-4000-f000-000000000903', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000008', 'Nico', 'Neu', 'P0903', 'neu@muster-retail.test', '2026-11-01', null, null, '00000000-0000-4000-c000-000000000001'),
  ('00000000-0000-4000-f000-000000000904', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000003', 'Rita', 'Reset', 'P0904', 'reset@muster-retail.test', '2021-02-01', null, null, '00000000-0000-4000-c000-000000000002'),
  ('00000000-0000-4000-f000-000000000905', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000009', 'Otto', 'Ausgetreten', 'P0905', 'ausgetreten@muster-retail.test', '2020-05-01', '2026-11-30', '00000000-0000-4000-d000-000000000002', null);

-- 75 Filialmitarbeiter (5 pro Filiale) und 5 Springer (3 Pool Region Ost, 2 Pool Region West)
create function pg_temp.seed_employees() returns void language plpgsql as $$
declare
  first_names text[] := array['Laura','Jonas','Sara','Luca','Lea','Noah','Nina','Elias','Anna','David',
    'Julia','Levin','Lara','Nils','Mila','Tim','Selina','Fabian','Alina','Marco','Chiara','Simon','Elena',
    'Matteo','Jana','Yannick','Amélie','Lukas','Céline','Remo','Zoé','Adrian','Leonie','Gian','Valentina','Samuel',
    'Aline','Dario','Ronja','Florian'];
  last_names text[] := array['Meier','Keller','Brunner','Steiner','Baumann','Huber','Frei','Gerber','Moser','Widmer',
    'Zimmermann','Fischer','Schmid','Weber','Graf','Wyss','Roth','Bühler','Suter','Hofmann','Rochat','Favre',
    'Bonvin','Rossi','Bernasconi','Lehmann','Kunz','Lüthi','Imhof','Marti','Egli','Arnold','Vogel','Bachmann',
    'Hess','Ammann','Zürcher','Kälin','Odermatt','Christen'];
  n integer;
  v_id uuid;
  v_loc uuid;
  v_unit uuid;
  v_entry date;
begin
  for n in 1..80 loop
    v_id := ('00000000-0000-4000-f000-' || lpad(n::text, 12, '0'))::uuid;
    v_loc := null;
    v_unit := null;
    if n <= 75 then
      v_loc := ('00000000-0000-4000-d000-' || lpad((((n - 1) / 5) + 1)::text, 12, '0'))::uuid;
    elsif n <= 78 then
      v_unit := '00000000-0000-4000-c000-000000000001';
    else
      v_unit := '00000000-0000-4000-c000-000000000003';
    end if;
    v_entry := make_date(2017 + (n % 9), 1 + (n % 12), 1);
    insert into public.employees (id, company_id, first_name, last_name, personnel_number, email, phone, entry_date, location_id, org_unit_id)
    values (v_id, '00000000-0000-4000-a000-000000000001',
            first_names[1 + (n * 7) % 40], last_names[1 + (n * 11) % 40],
            'P' || lpad((1000 + n)::text, 4, '0'),
            case when n % 3 = 0 then null else lower(first_names[1 + (n * 7) % 40] || '.' || last_names[1 + (n * 11) % 40] || n) || '@beispiel.test' end,
            case when n % 2 = 0 then '+41 79 555 ' || lpad(n::text, 2, '0') || ' ' || lpad((n * 3 % 100)::text, 2, '0') end,
            v_entry, v_loc, v_unit);
    if n % 4 = 0 then
      -- Stundenlohn
      insert into public.employment_terms (company_id, employee_id, valid_from, kind, min_hours_month, max_hours_month)
      values ('00000000-0000-4000-a000-000000000001', v_id, v_entry, 'hourly', case when n % 8 = 0 then 20 end, 80);
    elsif n % 7 = 0 then
      -- Historie: zuerst 100 %, ab März 2026 80 %
      insert into public.employment_terms (company_id, employee_id, valid_from, kind, pensum_pct)
      values ('00000000-0000-4000-a000-000000000001', v_id, v_entry, 'salaried', 100),
             ('00000000-0000-4000-a000-000000000001', v_id, '2026-03-01', 'salaried', 80);
    else
      insert into public.employment_terms (company_id, employee_id, valid_from, kind, pensum_pct)
      values ('00000000-0000-4000-a000-000000000001', v_id, v_entry, 'salaried',
              (array[100, 80, 60, 100, 90, 40, 70, 50])[1 + n % 8]);
    end if;
  end loop;
end $$;
select pg_temp.seed_employees();

insert into public.employment_terms (company_id, employee_id, valid_from, kind, pensum_pct, max_hours_month) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-f000-000000000901', '2019-04-01', 'salaried', 100, null),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-f000-000000000902', '2022-08-15', 'salaried', 60, null),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-f000-000000000904', '2021-02-01', 'salaried', 80, null),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-f000-000000000905', '2020-05-01', 'salaried', 100, null);
insert into public.employment_terms (company_id, employee_id, valid_from, kind, max_hours_month) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-f000-000000000903', '2026-11-01', 'hourly', 60);

-- Standorte (Etappe 4, frei erfunden) ---------------------------------------------------
-- Öffnungszeiten: Wochentag → Zeitspannen; fehlender Tag = geschlossen
create function pg_temp.seed_hours(p_location uuid, p_from date, p_week jsonb) returns void language plpgsql as $$
declare
  v_set uuid;
  v_day integer;
begin
  insert into public.opening_hour_sets (company_id, location_id, valid_from)
  values ('00000000-0000-4000-a000-000000000001', p_location, p_from) returning id into v_set;
  for v_day in 1..7 loop
    insert into public.opening_hours (company_id, set_id, weekday, starts, ends)
    select '00000000-0000-4000-a000-000000000001', v_set, v_day, (x ->> 0)::time, (x ->> 1)::time
    from jsonb_array_elements(coalesce(p_week -> v_day::text, '[]'::jsonb)) x;
  end loop;
end $$;

-- Standard: Mo–Fr 09:00–19:00, Sa 09:00–17:00
select pg_temp.seed_hours(l.id, '2026-01-01',
  '{"1":[["09:00","19:00"]],"2":[["09:00","19:00"]],"3":[["09:00","19:00"]],"4":[["09:00","19:00"]],"5":[["09:00","19:00"]],"6":[["09:00","17:00"]]}')
from public.locations l
where l.short_code not in ('ZH-BHF', 'BE-BHF', 'TG-FRF');

-- Bahnhof-Filialen zusätzlich sonntags
select pg_temp.seed_hours(l.id, '2026-01-01',
  '{"1":[["08:00","20:00"]],"2":[["08:00","20:00"]],"3":[["08:00","20:00"]],"4":[["08:00","20:00"]],"5":[["08:00","20:00"]],"6":[["08:00","18:00"]],"7":[["10:00","18:00"]]}')
from public.locations l
where l.short_code in ('ZH-BHF', 'BE-BHF');

-- Frauenfeld: Mittagspause, Mittwochnachmittag geschlossen
select pg_temp.seed_hours('00000000-0000-4000-d000-000000000005', '2026-01-01',
  '{"1":[["09:00","12:00"],["13:30","18:30"]],"2":[["09:00","12:00"],["13:30","18:30"]],"3":[["09:00","12:00"]],"4":[["09:00","12:00"],["13:30","18:30"]],"5":[["09:00","12:00"],["13:30","18:30"]],"6":[["09:00","16:00"]]}');

-- Luzern Schwanenplatz: Winterzeiten ab 1.11.2026 (Historie)
select pg_temp.seed_hours('00000000-0000-4000-d000-000000000010', '2026-11-01',
  '{"1":[["09:30","18:30"]],"2":[["09:30","18:30"]],"3":[["09:30","18:30"]],"4":[["09:30","18:30"]],"5":[["09:30","18:30"]],"6":[["09:00","16:00"]]}');

-- Ausnahmen
insert into public.location_exceptions (company_id, location_id, date_from, date_to, kind, label) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-d000-000000000002', '2027-01-04', '2027-01-04', 'closed', 'Inventur');
insert into public.location_exceptions (id, company_id, location_id, date_from, date_to, kind, label) values
  ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-d000-000000000008', '2026-12-20', '2026-12-20', 'hours', 'Sonntagsverkauf');
insert into public.location_exception_hours (company_id, exception_id, starts, ends) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-9000-000000000001', '11:00', '17:00');

-- Feiertagswahl: Zürich Bahnhofstrasse ist am Stephanstag verkürzt geöffnet
insert into public.location_exceptions (id, company_id, location_id, date_from, date_to, kind, label, is_holiday, holiday_key) values
  ('00000000-0000-4000-9000-000000000002', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-d000-000000000001', '2026-12-26', '2026-12-26', 'hours', 'Stephanstag', true, 'stephanstag');
insert into public.location_exception_hours (company_id, exception_id, starts, ends) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-9000-000000000002', '10:00', '17:00');

-- Planung (Etappe 5, frei erfunden) --------------------------------------------------------
-- Unternehmensvorlagen (Pausen nach Arbeitsgesetz) und eine Filialvorlage
insert into public.shift_templates (id, company_id, location_id, name, starts, ends, break_minutes, sort) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000001', null, 'Früh', '08:00', '14:00', 15, 480),
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-a000-000000000001', null, 'Mittel', '10:00', '16:00', 15, 600),
  ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-a000-000000000001', null, 'Spät', '13:00', '19:30', 15, 780),
  ('00000000-0000-4000-8000-000000000004', '00000000-0000-4000-a000-000000000001', null, 'Ganztag', '09:00', '18:30', 30, 540),
  ('00000000-0000-4000-8000-000000000005', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-d000-000000000001', 'Sonntag', '10:00', '18:00', 30, 600);

-- Schicht anlegen: Vorlage (F/M/S/G/SO) oder eigene Zeiten; Mitarbeiter-Nr. (null = offen)
create function pg_temp.seed_shift(p_location integer, p_employee integer, p_day date, p_template text,
  p_starts time default null, p_ends time default null, p_break integer default null) returns void
language plpgsql as $$
declare
  v_tpl public.shift_templates;
begin
  if p_template is not null then
    select * into v_tpl from public.shift_templates
    where id = ('00000000-0000-4000-8000-' || lpad(case p_template when 'F' then 1 when 'M' then 2 when 'S' then 3 when 'G' then 4 else 5 end::text, 12, '0'))::uuid;
  end if;
  insert into public.shifts (company_id, location_id, plan_week_id, day, starts, ends, break_minutes, employee_id, template_id)
  values ('00000000-0000-4000-a000-000000000001',
          ('00000000-0000-4000-d000-' || lpad(p_location::text, 12, '0'))::uuid,
          '00000000-0000-0000-0000-000000000000',  -- setzt der Trigger
          p_day, coalesce(p_starts, v_tpl.starts), coalesce(p_ends, v_tpl.ends), coalesce(p_break, v_tpl.break_minutes),
          case when p_employee is null then null else ('00000000-0000-4000-f000-' || lpad(p_employee::text, 12, '0'))::uuid end,
          v_tpl.id);
end $$;

-- Zürich Bahnhofstrasse (1): Sandra 901, Mia 902, Mitarbeiter 1–5
-- KW 51 (14.–20.12.2026): normale Woche
select pg_temp.seed_shift(1, x.emp, x.day::date, x.tpl) from (values
  (901, '2026-12-14', 'G'), (901, '2026-12-15', 'G'), (901, '2026-12-16', 'G'), (901, '2026-12-17', 'G'), (901, '2026-12-18', 'F'),
  (902, '2026-12-14', 'S'), (902, '2026-12-16', 'S'), (902, '2026-12-18', 'S'), (902, '2026-12-19', 'M'),
  (1, '2026-12-14', 'F'), (1, '2026-12-15', 'F'), (1, '2026-12-17', 'S'), (1, '2026-12-18', 'G'), (1, '2026-12-19', 'F'),
  (2, '2026-12-15', 'S'), (2, '2026-12-16', 'F'), (2, '2026-12-17', 'F'), (2, '2026-12-19', 'S'),
  (3, '2026-12-14', 'M'), (3, '2026-12-15', 'M'), (3, '2026-12-16', 'G'), (3, '2026-12-18', 'G'), (3, '2026-12-19', 'G'),
  (4, '2026-12-17', 'M'), (4, '2026-12-20', 'SO'),
  (5, '2026-12-16', 'M'), (5, '2026-12-19', 'M')
) as x(emp, day, tpl);
-- KW 52 (21.–27.12.2026): Weihnachten geschlossen, Stephanstag verkürzt geöffnet
select pg_temp.seed_shift(1, x.emp, x.day::date, x.tpl) from (values
  (901, '2026-12-21', 'G'), (901, '2026-12-22', 'G'), (901, '2026-12-23', 'G'), (901, '2026-12-24', 'F'),
  (902, '2026-12-21', 'S'), (902, '2026-12-23', 'S'), (902, '2026-12-24', 'M'),
  (1, '2026-12-21', 'F'), (1, '2026-12-24', 'F'),
  (2, '2026-12-21', 'M'), (2, '2026-12-22', 'S'), (2, '2026-12-24', 'S'),
  (3, '2026-12-21', 'S'), (3, '2026-12-22', 'M'), (3, '2026-12-23', 'M'), (3, '2026-12-24', 'G'),
  (4, '2026-12-23', 'F'), (4, '2026-12-27', 'SO'),
  -- Mitarbeiter 5 (40 %) deutlich über dem Soll
  (5, '2026-12-21', 'G'), (5, '2026-12-22', 'G'), (5, '2026-12-23', 'G'), (5, '2026-12-24', 'F'),
  -- offene Schichten
  (null, '2026-12-21', 'S'), (null, '2026-12-24', 'M')
) as x(emp, day, tpl);
-- Zu kurze Ruhezeit: Dienstag bis 20:30, Mittwoch ab 07:00 (10,5 h)
select pg_temp.seed_shift(1, 1, '2026-12-22', null, '14:30', '20:30', 15);
select pg_temp.seed_shift(1, 1, '2026-12-23', null, '07:00', '12:00', 0);
-- Schicht am Feiertag (Weihnachten, Filiale geschlossen)
select pg_temp.seed_shift(1, 901, '2026-12-25', null, '10:00', '16:00', 15);
-- Stephanstag: eine besetzt, eine offen
select pg_temp.seed_shift(1, 3, '2026-12-26', null, '10:00', '17:00', 15);
select pg_temp.seed_shift(1, null, '2026-12-26', null, '10:00', '17:00', 15);

-- Zürich Oerlikon (2): Mitarbeiter 6–10
select pg_temp.seed_shift(2, x.emp, x.day::date, x.tpl) from (values
  (6, '2026-12-14', 'G'), (7, '2026-12-15', 'G'), (9, '2026-12-16', 'S'), (10, '2026-12-17', 'M'), (8, '2026-12-19', 'M'),
  (6, '2026-12-21', 'G'), (6, '2026-12-22', 'G'), (6, '2026-12-23', 'M'),
  (7, '2026-12-21', 'M'), (7, '2026-12-22', 'S'), (7, '2026-12-23', 'G'), (7, '2026-12-24', 'G'),
  (8, '2026-12-24', 'M'),
  (9, '2026-12-21', 'S'), (9, '2026-12-23', 'S'), (9, '2026-12-24', 'S'),
  (10, '2026-12-22', 'M'), (10, '2026-12-24', 'M'),
  (null, '2026-12-23', 'S')
) as x(emp, day, tpl);
