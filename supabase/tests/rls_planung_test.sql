-- RLS-Tests Etappe 5: Planung I – Schichten, Vorlagen, Konfliktprüfung, Stunden, pro Rolle mit Gegenproben.
-- Konten (seed.sql): …b002 Company Admin · …b004 Verkaufsleiter · …b005 Regionalleiter Ost
-- · …b006 Shopleiter ZH-BHF + ZH-OER · …b007 Shop-Mitarbeiterin ZH-BHF
-- Standorte: …d001 ZH-BHF (Mo–Fr 08–20) · …d002 ZH-OER · …d003 ZH-ALT (Region Ost) · …d007 Bern Bahnhof
-- Mitarbeiter: …f901 Sandra (ZH-BHF, 100 %) · …f902 Mia (ZH-BHF, 60 %) · …f006 (ZH-OER) · …f011 (ZH-ALT)
-- · …f905 Otto (ZH-OER, ausgetreten 30.11.2026)
begin;
create extension if not exists pgtap with schema extensions;
select plan(54);

create function pg_temp.als(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-b000-' || p_user, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', '00000000-0000-4000-b000-' || p_user, true);
$$;

-- Codes der Prüfung für eine Schicht (als Text, sortiert)
create function pg_temp.codes(p_location text, p_day date, p_starts time, p_ends time, p_break integer, p_employee text)
returns text language sql as $$
  select coalesce(string_agg(code || ':' || severity, ',' order by code), '')
  from public.check_shift(('00000000-0000-4000-d000-' || p_location)::uuid, p_day, p_starts, p_ends, p_break,
    case when p_employee is null then null else ('00000000-0000-4000-f000-' || p_employee)::uuid end, null)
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

-- Pausen und Soll (ohne Anmeldung berechnet) ------------------------------------------------
select is(app.legal_break(330), 0, 'Bis 5,5 h Arbeitszeit keine Pause');
select is(app.suggest_break(360), 15, '6 h Präsenz: 15 Min. Pause');
select is(app.suggest_break(480), 30, '8 h Präsenz: 30 Min. Pause');
select is(app.suggest_break(600), 60, '10 h Präsenz: 60 Min. Pause');
-- …f007: 100 % bis 28.2.2026, ab 1.3.2026 80 % → 6 Tage × 6 h + 1 Tag × 4,8 h
select is(app.target_minutes('00000000-0000-4000-f000-000000000007', '2026-02-23', '2026-03-01'), 2448,
  'Soll anteilig pro Kalendertag bei Pensumwechsel (E80)');
-- …f001: Eintritt Donnerstag 1.2.2018, 80 % → 4 Tage × 4,8 h
select is(app.target_minutes('00000000-0000-4000-f000-000000000001', '2018-01-29', '2018-02-04'), 1152,
  'Soll anteilig bei Eintritt mitten in der Woche');

-- Doppelbuchung auch über Filialen hinweg in der Datenbank gesperrt (E38)
select throws_ok($$insert into public.shifts (company_id, location_id, plan_week_id, day, starts, ends, employee_id)
  values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-d000-000000000001', '00000000-0000-0000-0000-000000000000',
          '2026-12-21', '12:00', '15:00', '00000000-0000-4000-f000-000000000006')$$,
  '23P01', null, 'Doppelbuchung an zwei Filialen wird von der Datenbank verhindert');

-- Shopleiter: plant seine Filialen ------------------------------------------------------------
set local role authenticated;
select pg_temp.als('000000000006');
select is((select count(distinct location_id)::int from public.shifts), 2, 'Shopleiter sieht Schichten seiner zwei Filialen');
select lives_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000001', '2027-02-01', '09:00', '15:00', 15,
  '00000000-0000-4000-f000-000000000902', '00000000-0000-4000-8000-000000000001', null)$$, 'Shopleiter legt eine Schicht an');
select is((select status::text from public.plan_weeks where location_id = '00000000-0000-4000-d000-000000000001' and week_start = '2027-02-01'),
  'draft', 'Planwoche entsteht als Entwurf');
select lives_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000001', '2027-02-01', '16:00', '24:00', 30,
  null, null, null)$$, 'Offene Schicht bis 24:00');
select throws_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000001', '2027-02-01', '14:00', '18:00', 0,
  '00000000-0000-4000-f000-000000000902', null, null)$$, 'P0001', 'Die Person ist zu dieser Zeit bereits eingeplant',
  'Doppelbuchung wird abgelehnt');
select lives_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000001', '2027-02-01', '15:00', '18:00', 0,
  '00000000-0000-4000-f000-000000000902', null, null)$$, 'Anschliessende Schicht ist keine Doppelbuchung');
select throws_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000001', '2027-02-02', '15:00', '12:00', 0,
  null, null, null)$$, '22023', null, 'Ende vor Beginn wird abgelehnt');
select throws_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000001', '2027-02-02', '08:03', '12:00', 0,
  null, null, null)$$, '22023', null, 'Zeit ausserhalb des 5-Minuten-Rasters wird abgelehnt');
select throws_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000001', '2027-02-02', '08:00', '12:00', 240,
  null, null, null)$$, '22023', null, 'Pause länger als die Schicht wird abgelehnt');
select throws_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000001', '2027-02-02', '08:00', '12:00', 0,
  '00000000-0000-4000-f000-000000000011', null, null)$$, 'P0001', 'Mitarbeiter ist hier nicht planbar',
  'Mitarbeiter einer anderen Filiale ist (noch) nicht planbar');
select throws_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000003', '2027-02-02', '08:00', '12:00', 0,
  null, null, null)$$, '42501', null, 'Shopleiter plant keine fremde Filiale');

-- Gleichzeitiges Bearbeiten: Version
select lives_ok($$select public.save_shift(s.id, s.location_id, s.day, '08:30', '15:00', 15, s.employee_id, null, 1)
  from public.shifts s where s.location_id = '00000000-0000-4000-d000-000000000001' and s.day = '2027-02-01' and s.starts = '09:00'$$,
  'Schicht mit aktueller Version ändern');
select is((select version from public.shifts where location_id = '00000000-0000-4000-d000-000000000001' and day = '2027-02-01' and starts = '08:30'),
  2, 'Version steigt mit jeder Änderung');
select throws_ok($$select public.save_shift(s.id, s.location_id, s.day, '09:00', '15:00', 15, s.employee_id, null, 1)
  from public.shifts s where s.location_id = '00000000-0000-4000-d000-000000000001' and s.day = '2027-02-01' and starts = '08:30'$$,
  'P0001', 'Die Schicht wurde inzwischen geändert', 'Veraltete Version wird abgelehnt');
select lives_ok($$select public.delete_shift(s.id, s.version) from public.shifts s
  where s.location_id = '00000000-0000-4000-d000-000000000001' and s.day = '2027-02-01' and s.employee_id is null$$,
  'Schicht löschen');
select throws_ok($$delete from public.shifts$$, '42501', null, 'Kein direktes Schreiben in die Tabelle');

-- Konfliktprüfung: jede Regel (E38, E42)
select is(pg_temp.codes('000000000001', '2027-02-03', '08:00', '17:00', 0, null), 'break_short:warning',
  'Zu kurze Pause ist eine Warnung');
select is(pg_temp.codes('000000000001', '2026-12-25', '10:00', '14:00', 0, null), 'closed_day:warning',
  'Schicht am Feiertag ist eine Warnung');
select is(pg_temp.codes('000000000001', '2027-02-03', '06:00', '10:00', 0, null), 'outside_hours:info',
  'Schicht vor Öffnung minus Vorlaufzeit ist ein Hinweis');
select is(pg_temp.codes('000000000001', '2027-02-03', '07:30', '20:30', 60, null), '',
  'Öffnungszeit ± Vor- und Nachlaufzeit ist in Ordnung');
select is(pg_temp.codes('000000000001', '2026-12-21', '12:00', '15:00', 0, '000000000901'), 'double_booking:block',
  'Überschneidung mit eigener Schicht blockiert');
select is((select detail from public.check_shift('00000000-0000-4000-d000-000000000001', '2026-12-21', '12:00', '15:00', 0,
  '00000000-0000-4000-f000-000000000006', null)), '{"same_location": false}'::jsonb,
  'Doppelbuchung an fremder Filiale verrät keine Details');
select is((select string_agg(code, ',') from public.week_conflicts('00000000-0000-4000-d000-000000000001', '2026-12-21') c
  join public.shifts s on s.id = c.shift_id where s.day = '2026-12-22' and s.starts = '14:30'), 'rest_short',
  'Zu kurze Ruhezeit aus den Demo-Daten');
select is(pg_temp.codes('000000000002', '2026-12-21', '10:00', '16:00', 15, '000000000905'), 'employment:warning',
  'Schicht nach Austritt ist eine Warnung');
select isnt_empty($$select 1 from public.week_conflicts('00000000-0000-4000-d000-000000000001', '2026-12-21')
  where code = 'hours_over' and severity = 'info'$$, 'Stunden deutlich über Soll sind ein Hinweis');
select is((select week_planned from public.plan_hours('00000000-0000-4000-d000-000000000001', '2026-12-21')
  where employee_id = '00000000-0000-4000-f000-000000000901'), 2310, 'Geplante Minuten der Woche (ohne Pause)');
select is((select week_target from public.plan_hours('00000000-0000-4000-d000-000000000001', '2026-12-21')
  where employee_id = '00000000-0000-4000-f000-000000000901'), 2520, 'Soll der Woche bei 100 % und 42 h');

-- Vorlagen (E79)
select lives_ok($$select public.save_shift_template(null, '00000000-0000-4000-d000-000000000001', 'Inventur', '06:00', '12:00', 15, true)$$,
  'Shopleiter legt eine Filialvorlage an');
select throws_ok($$select public.save_shift_template(null, null, 'Nacht', '18:00', '24:00', 15, true)$$,
  '42501', null, 'Shopleiter legt keine Unternehmensvorlage an');
select throws_ok($$select public.save_shift_template('00000000-0000-4000-8000-000000000001', null, 'Früh', '07:00', '13:00', 15, true)$$,
  '42501', null, 'Shopleiter ändert keine Unternehmensvorlage');
select throws_ok($$select public.set_planning_rules(9, 6, 50, 10)$$, '42501', null, 'Shopleiter ändert keine Planungsregeln');
reset role;

-- Company Admin: Vorlagen und Planungsregeln (E77) ---------------------------------------------
set local role authenticated;
select pg_temp.als('000000000002');
select lives_ok($$select public.save_shift_template(null, null, 'Abend', '16:00', '20:00', 0, true)$$,
  'Company Admin legt eine Unternehmensvorlage an');
select throws_ok($$select public.save_shift_template(null, null, 'abend ', '17:00', '20:00', 0, true)$$,
  'P0001', null, 'Gleicher Name (aktive Vorlage) wird abgelehnt');
select throws_ok($$select public.set_planning_rules(5, 6, 50, 10)$$, '23514', null, 'Ruhezeit unter 8 h wird abgelehnt');
select lives_ok($$select public.set_planning_rules(11, 5, 40, 10)$$, 'Company Admin ändert Planungsregeln');
-- Sandra: Mo–Fr in KW 51 (41,75 h); ein Samstag ergibt 6 Tage am Stück und über 40 h
select is(pg_temp.codes('000000000001', '2026-12-19', '09:00', '12:00', 0, '000000000901'),
  'consecutive_days:warning,weekly_max:warning', 'Arbeitstage am Stück und Höchstarbeitszeit nach den Regeln des Unternehmens');
reset role;

-- Regionalleiter Ost: plant im Ast ---------------------------------------------------------------
set local role authenticated;
select pg_temp.als('000000000005');
select lives_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000003', '2027-02-02', '09:00', '15:00', 15,
  '00000000-0000-4000-f000-000000000011', null, null)$$, 'Regionalleiter plant im Ast');
select throws_ok($$select * from public.week_conflicts('00000000-0000-4000-d000-000000000007', '2026-12-21')$$,
  '42501', null, 'Regionalleiter sieht keine Planung ausserhalb des Asts');
select is_empty($$select 1 from public.shifts where location_id = '00000000-0000-4000-d000-000000000007'$$,
  'Regionalleiter liest keine fremden Schichten');
reset role;

-- Shop-Mitarbeiterin: sieht in Etappe 5 keine Schichten --------------------------------------------
set local role authenticated;
select pg_temp.als('000000000007');
select is_empty('select 1 from public.shifts', 'Shop-Mitarbeiterin sieht keine Entwürfe');
select is_empty('select 1 from public.shift_templates', 'Shop-Mitarbeiterin sieht keine Vorlagen');
select throws_ok($$select * from public.plan_hours('00000000-0000-4000-d000-000000000001', '2026-12-21')$$,
  '42501', null, 'Shop-Mitarbeiterin sieht keine Stunden anderer');
select throws_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000001', '2027-02-02', '08:00', '12:00', 0,
  null, null, null)$$, '42501', null, 'Shop-Mitarbeiterin plant nicht');
reset role;

-- Mandantentrennung und Support ---------------------------------------------------------------------
set local role authenticated;
select pg_temp.als('0000000000ff');
select is_empty('select 1 from public.shifts', 'Fremder Mandant sieht keine Schichten');
select throws_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000001', '2027-02-02', '08:00', '12:00', 0,
  null, null, null)$$, '42501', null, 'Fremder Mandant plant nicht');
select pg_temp.als('000000000002');
select public.grant_support_access(1);
select pg_temp.als('000000000001');
select public.start_support_session('00000000-0000-4000-a000-000000000001');
select isnt_empty('select 1 from public.shifts', 'Support liest die Planung');
select throws_ok($$select public.save_shift(null, '00000000-0000-4000-d000-000000000001', '2027-02-02', '08:00', '12:00', 0,
  null, null, null)$$, '42501', null, 'Support plant nicht');
reset role;

select * from finish();
rollback;
