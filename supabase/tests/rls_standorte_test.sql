-- RLS-Tests Etappe 4: Standorte, Öffnungszeiten, Ausnahmen, Feiertage – pro Rolle mit Gegenproben.
-- Konten (seed.sql): …b002 Company Admin · …b004 Verkaufsleiter · …b005 Regionalleiter Ost
-- · …b006 Shopleiter ZH-BHF + ZH-OER · …b007 Shop-Mitarbeiterin ZH-BHF
-- Standorte: …d001 ZH-BHF · …d003 ZH-ALT (beide Region Ost) · …d006 Winterthur · …d007 Bern Bahnhof
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

create function pg_temp.als(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-b000-' || p_user, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', '00000000-0000-4000-b000-' || p_user, true);
$$;

-- Fremder Mandant
insert into auth.users (id, aud, role, email) values
  ('00000000-0000-4000-b000-0000000000ff', 'authenticated', 'authenticated', 'fremd@fremd.test');
insert into public.companies (id, name) values ('00000000-0000-4000-a000-0000000000ff', 'Fremd AG');
insert into public.profiles (id, company_id, full_name, email)
values ('00000000-0000-4000-b000-0000000000ff', '00000000-0000-4000-a000-0000000000ff', 'Fritz Fremd', 'fremd@fremd.test');
insert into public.role_assignments (company_id, profile_id, role, org_unit_id)
values ('00000000-0000-4000-a000-0000000000ff', '00000000-0000-4000-b000-0000000000ff', 'company_admin',
  (select id from public.org_units where company_id = '00000000-0000-4000-a000-0000000000ff' and parent_id is null));

-- Kantonsfeiertage (ohne Anmeldung berechnet) ---------------------------------------
select is(app.easter(2026), '2026-04-05'::date, 'Ostersonntag 2026');
select is(app.easter(2027), '2027-03-28'::date, 'Ostersonntag 2027');
select is((select day from public.canton_holidays('ZH', 2027) where holiday_key = 'auffahrt'), '2027-05-06'::date,
  'Auffahrt 2027 = Ostern + 39');
select is_empty($$select 1 from public.canton_holidays('TI', 2026) where holiday_key = 'karfreitag'$$,
  'Tessin hat keinen Karfreitag');
select isnt_empty($$select 1 from public.canton_holidays('LU', 2026) where holiday_key = 'fronleichnam' and day = '2026-06-04'$$,
  'Luzern hat Fronleichnam (4.6.2026)');
select is((select day from public.canton_holidays('GE', 2026) where holiday_key = 'jeune_genevois'), '2026-09-10'::date,
  'Genfer Bettag 2026');
select is((select day from public.canton_holidays('VD', 2026) where holiday_key = 'bettagsmontag'), '2026-09-21'::date,
  'Bettagsmontag 2026');

-- Regionalleiter Ost: pflegt im Ast, ausserhalb nicht ----------------------------------
set local role authenticated;
select pg_temp.als('000000000005');
select lives_ok($$select public.update_location_details('00000000-0000-4000-d000-000000000003', 'Zürich Altstetten', 'ZH-ALT',
  'Badenerstrasse 1', '8048', 'Zürich', 'ZH', 15, 45)$$, 'Regionalleiter ändert Stammdaten im Ast');
select is((select lead_minutes from public.locations where id = '00000000-0000-4000-d000-000000000003'), 15,
  'Vorlaufzeit gespeichert');
select throws_ok($$select public.update_location_details('00000000-0000-4000-d000-000000000007', 'Bern', 'BE-BHF',
  null, null, null, 'BE', 30, 30)$$, '42501', null, 'Regionalleiter ändert keinen Standort ausserhalb des Asts');
select throws_ok($$select public.update_location_details('00000000-0000-4000-d000-000000000003', 'Zürich Altstetten', 'ZH-ALT',
  null, null, null, 'XX', 30, 30)$$, '22023', null, 'Ungültiger Kanton wird abgelehnt');
select lives_ok($$select public.update_location('00000000-0000-4000-d000-000000000003', 'Zürich Altstetten', 'ZH-ALT')$$,
  'Regionalleiter ändert Name und Kürzel (Matrix Block 2)');

-- Öffnungszeiten (E74)
select lives_ok($$select public.save_opening_hours('00000000-0000-4000-d000-000000000003', null, '2027-01-01',
  '{"1":[["09:00","12:00"],["13:00","18:00"]],"6":[["09:00","16:00"]]}')$$, 'Neuer Satz ab Datum');
select throws_ok($$select public.save_opening_hours('00000000-0000-4000-d000-000000000003',
  (select id from public.opening_hour_sets where location_id = '00000000-0000-4000-d000-000000000003' and valid_from = '2026-01-01'),
  '2026-01-01', '{"1":[["08:00","18:00"]]}')$$, 'P0001', null, 'Älterer Satz ist gesperrt');
select throws_ok($$select public.save_opening_hours('00000000-0000-4000-d000-000000000003', null, '2026-06-01', '{}')$$,
  'P0001', null, 'Neuer Satz muss nach dem letzten beginnen');
select throws_ok($$select public.save_opening_hours('00000000-0000-4000-d000-000000000003', null, '2027-06-01',
  '{"1":[["09:00","13:00"],["12:00","18:00"]]}')$$, '22023', null, 'Überschneidende Zeitspannen werden abgelehnt');
select throws_ok($$select public.save_opening_hours('00000000-0000-4000-d000-000000000003', null, '2027-06-01',
  '{"1":[["09:03","18:00"]]}')$$, '22023', null, 'Zeiten ausserhalb des 5-Minuten-Rasters werden abgelehnt');
select results_eq($$select spans from public.location_days('00000000-0000-4000-d000-000000000003', '2027-01-04', '2027-01-04')$$,
  $$values ('[["09:00","12:00"],["13:00","18:00"]]'::jsonb)$$, 'Neuer Satz gilt ab seinem Datum');
select results_eq($$select is_open from public.location_days('00000000-0000-4000-d000-000000000003', '2027-01-05', '2027-01-05')$$,
  $$values (false)$$, 'Tag ohne Zeitspanne ist geschlossen');

-- Ausnahmen (E26)
select lives_ok($$select public.save_location_exception('00000000-0000-4000-d000-000000000003', null, '2027-02-01', '2027-02-03',
  'closed', 'Umbau', false, '[]')$$, 'Ausnahme erfassen');
select throws_ok($$select public.save_location_exception('00000000-0000-4000-d000-000000000003', null, '2027-02-03', '2027-02-04',
  'closed', 'Doppelt', false, '[]')$$, 'P0001', null, 'Überschneidende Ausnahmen werden abgelehnt');
select throws_ok($$select public.save_location_exception('00000000-0000-4000-d000-000000000003', null, '2027-03-05', '2027-03-01',
  'closed', 'Verkehrt', false, '[]')$$, '22023', null, 'Bis vor von wird abgelehnt');
select throws_ok($$select public.save_location_exception('00000000-0000-4000-d000-000000000003', null, '2027-03-01', '2028-06-01',
  'closed', 'Zu lang', false, '[]')$$, '22023', null, 'Zeitraum über einem Jahr wird abgelehnt');
select results_eq($$select source, is_open, label from public.location_days('00000000-0000-4000-d000-000000000003', '2027-02-02', '2027-02-02')$$,
  $$values ('exception'::text, false, 'Umbau'::text)$$, 'Ausnahme geht den regulären Zeiten vor');

-- Feiertage (E71): automatisch geschlossen, pro Datum änderbar
select results_eq($$select source, is_open, label from public.location_days('00000000-0000-4000-d000-000000000006', '2026-12-25', '2026-12-25')$$,
  $$values ('holiday'::text, false, 'Weihnachten'::text)$$, 'Feiertag ist ohne Bestätigung geschlossen');
select lives_ok($$select public.set_holiday_choice('00000000-0000-4000-d000-000000000003', 'stephanstag', '2026-12-26', 'hours',
  '[["10:00","16:00"]]')$$, 'Feiertag mit abweichenden Zeiten öffnen');
select results_eq($$select is_open, spans from public.location_days('00000000-0000-4000-d000-000000000003', '2026-12-26', '2026-12-26')$$,
  $$values (true, '[["10:00","16:00"]]'::jsonb)$$, 'Feiertagswahl wirkt');
select lives_ok($$select public.set_holiday_choice('00000000-0000-4000-d000-000000000003', 'stephanstag', '2026-12-26', 'regular', null)$$,
  'Feiertag auf reguläre Zeiten setzen');
select results_eq($$select source, is_open from public.location_days('00000000-0000-4000-d000-000000000003', '2026-12-26', '2026-12-26')$$,
  $$values ('regular'::text, true)$$, 'Reguläre Zeiten trotz Feiertag');
select throws_ok($$select public.set_holiday_choice('00000000-0000-4000-d000-000000000003', 'stephanstag', '2026-12-27', 'regular', null)$$,
  '22023', null, 'Feiertagswahl nur am Datum des Feiertags');
select throws_ok($$select * from public.location_days('00000000-0000-4000-d000-000000000003', '2026-01-01', '2027-12-31')$$,
  '22023', null, 'Tagesansicht höchstens 400 Tage');
select throws_ok($$insert into public.opening_hour_sets (company_id, location_id, valid_from)
  values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-d000-000000000003', '2028-01-01')$$,
  '42501', null, 'Kein direktes Schreiben in die Tabellen');
reset role;

-- Verkaufsleiter (Wurzel): pflegt überall ------------------------------------------------
set local role authenticated;
select pg_temp.als('000000000004');
select lives_ok($$select public.save_location_exception('00000000-0000-4000-d000-000000000007', null, '2027-01-10', '2027-01-10',
  'hours', 'Sonntagsverkauf', false, '[["11:00","17:00"]]')$$, 'Verkaufsleiter erfasst Ausnahme in Bern');
reset role;

-- Shopleiter: sieht seine Filialen samt Zeiten, ändert nichts -------------------------------
set local role authenticated;
select pg_temp.als('000000000006');
select is((select count(*)::int from public.opening_hour_sets), 2, 'Shopleiter sieht die Zeiten seiner zwei Filialen');
select throws_ok($$select public.update_location_details('00000000-0000-4000-d000-000000000001', 'X', 'ZH-BHF',
  null, null, null, 'ZH', 30, 30)$$, '42501', null, 'Shopleiter ändert keine Stammdaten');
select throws_ok($$select public.save_location_exception('00000000-0000-4000-d000-000000000001', null, '2027-03-01', '2027-03-01',
  'closed', 'Inventur', false, '[]')$$, '42501', null, 'Shopleiter erfasst keine Ausnahmen');
reset role;

-- Shop-Mitarbeiterin: nur die eigene Filiale ----------------------------------------------
set local role authenticated;
select pg_temp.als('000000000007');
select is((select count(*)::int from public.locations), 1, 'Shop-Mitarbeiterin sieht nur ihre Filiale');
select is((select count(*)::int from public.location_days('00000000-0000-4000-d000-000000000001', '2026-12-21', '2026-12-27')), 7,
  'Shop-Mitarbeiterin sieht die Woche ihrer Filiale');
select is_empty($$select 1 from public.location_days('00000000-0000-4000-d000-000000000003', '2026-12-21', '2026-12-27')$$,
  'Shop-Mitarbeiterin sieht keine fremde Filiale');
reset role;

-- Mandantentrennung und Support -------------------------------------------------------
set local role authenticated;
select pg_temp.als('0000000000ff');
select is_empty('select 1 from public.opening_hour_sets', 'Fremder Mandant sieht keine Öffnungszeiten');
select pg_temp.als('000000000002');
select public.grant_support_access(1);
select pg_temp.als('000000000001');
select public.start_support_session('00000000-0000-4000-a000-000000000001');
select throws_ok($$select public.set_holiday_choice('00000000-0000-4000-d000-000000000001', 'weihnachten', '2026-12-25', 'regular', null)$$,
  '42501', null, 'Support ändert keine Feiertage');
reset role;

select * from finish();
rollback;
