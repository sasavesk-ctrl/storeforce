-- RLS-Tests Etappe 3: Mitarbeiter, Anstellung, Konten – pro Rolle mit Gegenproben.
-- Konten (seed.sql): …b002 Company Admin · …b004 Verkaufsleiter · …b005 Regionalleiter Ost
-- · …b006 Shopleiter ZH-BHF + ZH-OER · …b007 Shop-Mitarbeiterin ZH-BHF · …b008 Pool Region Ost
-- · …b009 ausgetreten
begin;
create extension if not exists pgtap with schema extensions;
select plan(48);

-- setzt auch den älteren Schlüssel, weil svc_*-Funktionen (app.act_as) ihn in dieser Transaktion setzen
create function pg_temp.als(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-b000-' || p_user, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', '00000000-0000-4000-b000-' || p_user, true);
$$;

-- Testobjekte: neues Auth-Konto ohne Profil (für svc_create_account) und fremder Mandant
insert into auth.users (id, aud, role, email) values
  ('00000000-0000-4000-b000-0000000000a1', 'authenticated', 'authenticated', 'neu1@muster-retail.test'),
  ('00000000-0000-4000-b000-0000000000a2', 'authenticated', 'authenticated', 'neu2@muster-retail.test'),
  ('00000000-0000-4000-b000-0000000000ff', 'authenticated', 'authenticated', 'fremd@fremd.test');
insert into public.companies (id, name) values ('00000000-0000-4000-a000-0000000000ff', 'Fremd AG');
insert into public.profiles (id, company_id, full_name, email)
values ('00000000-0000-4000-b000-0000000000ff', '00000000-0000-4000-a000-0000000000ff', 'Fritz Fremd', 'fremd@fremd.test');
insert into public.role_assignments (company_id, profile_id, role, org_unit_id)
values ('00000000-0000-4000-a000-0000000000ff', '00000000-0000-4000-b000-0000000000ff', 'company_admin',
  (select id from public.org_units where company_id = '00000000-0000-4000-a000-0000000000ff' and parent_id is null));
insert into public.employees (id, company_id, first_name, last_name, entry_date, org_unit_id)
values ('00000000-0000-4000-f000-0000000000ff', '00000000-0000-4000-a000-0000000000ff', 'Fremd', 'Mitarbeiter', '2024-01-01',
  (select id from public.org_units where company_id = '00000000-0000-4000-a000-0000000000ff' and parent_id is null));

-- Erwartungen unabhängig von lokalen Änderungen
create temp table erwartet as
  select
    (select count(*)::int from public.employees e
       where e.company_id = '00000000-0000-4000-a000-000000000001'
         and app.employee_path(e.location_id, e.org_unit_id) operator(extensions.<@)
             (select path from public.org_units where id = '00000000-0000-4000-c000-000000000001')) as ost,
    (select count(*)::int from public.employees e
       where e.location_id in ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-d000-000000000002')) as shop;
grant select on erwartet to authenticated;

-- Regionalleiter Ost: Mitarbeiter im Ast verwalten, nicht ausserhalb ----------------------------
set local role authenticated;
select pg_temp.als('000000000005');
select results_eq('select count(*)::int from public.employees', 'select ost from erwartet',
  'Regionalleiter sieht genau die Mitarbeiter der Region Ost');
select is_empty($$select 1 from public.employees where location_id = '00000000-0000-4000-d000-000000000007'$$,
  'Regionalleiter sieht keine Mitarbeiter in Bern');
select lives_ok($$select public.create_employee('Tina', 'Test', 'T-001', 'tina@beispiel.test', null, '2026-01-01', null,
  '00000000-0000-4000-d000-000000000003', null, 'salaried', 80, null, null)$$, 'Regionalleiter erfasst Mitarbeiter im Ast');
select throws_ok($$select public.create_employee('Bruno', 'Bern', null, null, null, '2026-01-01', null,
  '00000000-0000-4000-d000-000000000007', null, 'salaried', 100, null, null)$$, '42501', null,
  'Regionalleiter erfasst keine Mitarbeiter ausserhalb des Asts');
select throws_ok($$select public.create_employee('Doppelt', 'Nummer', 't-001', null, null, '2026-01-01', null,
  '00000000-0000-4000-d000-000000000003', null, 'hourly', null, null, null)$$, 'P0001', null,
  'Personalnummer ist pro Unternehmen eindeutig (ohne Gross/Klein)');
select throws_ok($$select public.create_employee('Falsch', 'Art', null, null, null, '2026-01-01', null,
  '00000000-0000-4000-d000-000000000003', null, 'hourly', 50, null, null)$$, '23514', null,
  'Stundenlohn hat kein Pensum');
select throws_ok($$select public.update_employee(id, first_name, last_name, personnel_number, email, phone, entry_date, exit_date,
  '00000000-0000-4000-d000-000000000007', null) from public.employees where personnel_number = 'T-001'$$, '42501', null,
  'Regionalleiter verankert niemanden ausserhalb seines Asts (E70)');
select lives_ok($$select public.update_employee(id, first_name, last_name, personnel_number, email, phone, entry_date, exit_date,
  null, '00000000-0000-4000-c000-000000000001') from public.employees where personnel_number = 'T-001'$$,
  'Regionalleiter verschiebt innerhalb des Asts in den Pool');

-- Anstellung fortschreiben (E68)
select lives_ok($$select public.add_employment_term(id, '2026-06-01', 'salaried', 60, null, null) from public.employees where personnel_number = 'T-001'$$,
  'neue Anstellung ab Datum');
select throws_ok($$select public.add_employment_term(id, '2026-03-01', 'salaried', 50, null, null) from public.employees where personnel_number = 'T-001'$$,
  'P0001', null, 'neue Anstellung muss nach der letzten beginnen');
select throws_ok($$select public.update_employment_term(t.id, t.valid_from, 'salaried', 90, null, null)
  from public.employment_terms t join public.employees e on e.id = t.employee_id
  where e.personnel_number = 'T-001' and t.valid_from = '2026-01-01'$$, 'P0001', null, 'ältere Anstellung ist gesperrt');
select lives_ok($$select public.update_employment_term(t.id, '2026-07-01', 'hourly', null, 10, 40)
  from public.employment_terms t join public.employees e on e.id = t.employee_id
  where e.personnel_number = 'T-001' and t.valid_from = '2026-06-01'$$, 'jüngste Anstellung ist korrigierbar');
select throws_ok($$select public.update_employee(id, first_name, last_name, personnel_number, email, phone, '2026-08-01', exit_date,
  location_id, org_unit_id) from public.employees where personnel_number = 'T-001'$$, 'P0001', null,
  'Eintritt nicht nach einer späteren Anstellung');
select lives_ok($$select public.delete_employment_term(t.id)
  from public.employment_terms t join public.employees e on e.id = t.employee_id
  where e.personnel_number = 'T-001' and t.valid_from = '2026-07-01'$$, 'jüngste Anstellung lässt sich löschen');
select throws_ok($$select public.delete_employment_term(t.id)
  from public.employment_terms t join public.employees e on e.id = t.employee_id where e.personnel_number = 'T-001'$$,
  'P0001', null, 'die letzte Anstellung bleibt');
reset role;

-- Shopleiter: eigene Filialen lesen, nichts ändern ------------------------------------------------
set local role authenticated;
select pg_temp.als('000000000006');
select results_eq('select count(*)::int from public.employees', 'select shop from erwartet',
  'Shopleiter sieht genau die Mitarbeiter seiner 2 Filialen');
select isnt_empty($$select 1 from public.employment_terms t join public.employees e on e.id = t.employee_id
  where e.location_id = '00000000-0000-4000-d000-000000000001'$$, 'Shopleiter sieht das Pensum seiner Mitarbeiter');
select throws_ok($$select public.create_employee('Neu', 'Shop', null, null, null, '2026-01-01', null,
  '00000000-0000-4000-d000-000000000001', null, 'salaried', 50, null, null)$$, '42501', null, 'Shopleiter erfasst keine Mitarbeiter');
select throws_ok($$select public.set_employee_active('00000000-0000-4000-f000-000000000902', false)$$, '42501', null,
  'Shopleiter deaktiviert keine Mitarbeiter');
select throws_ok($$select public.check_account_manage('00000000-0000-4000-b000-000000000007')$$, '42501', null,
  'Shopleiter verwaltet keine Konten');
reset role;

-- Shop-Mitarbeiterin: nur sich selbst -------------------------------------------------------------
set local role authenticated;
select pg_temp.als('000000000007');
select results_eq('select count(*)::int from public.employees', array[1], 'Shop-Mitarbeiterin sieht nur sich selbst');
select results_eq($$select count(*)::int from public.employment_terms$$, array[1], 'und nur die eigene Anstellung');
select throws_ok($$select public.assign_role('00000000-0000-4000-b000-000000000008', 'shop_employee', null, '00000000-0000-4000-d000-000000000001')$$,
  'P0001', null, 'Shop-Mitarbeiter lässt sich nicht von Hand vergeben');
reset role;

-- Konten anlegen und verwalten ----------------------------------------------------------------------
set local role service_role;
select lives_ok($$select public.svc_create_account('00000000-0000-4000-b000-000000000005', '00000000-0000-4000-b000-0000000000a1',
  'neu1@muster-retail.test', '', false, (select id from public.employees where personnel_number = 'T-001'), null, null, null)$$,
  'Regionalleiter erstellt ein Konto für einen Mitarbeiter im Ast');
select throws_ok($$select public.svc_create_account('00000000-0000-4000-b000-000000000005', '00000000-0000-4000-b000-0000000000a2',
  'neu2@muster-retail.test', '', false, '00000000-0000-4000-f000-000000000031', null, null, null)$$, '42501', null,
  'Regionalleiter erstellt kein Konto für einen Mitarbeiter in Bern');
select throws_ok($$select public.svc_create_account('00000000-0000-4000-b000-000000000005', '00000000-0000-4000-b000-0000000000a2',
  'neu2@muster-retail.test', 'Rita Regio', true, null, 'regional_manager', '00000000-0000-4000-c000-000000000011', null)$$, '42501', null,
  'Regionalleiter erstellt kein Konto mit gleich hoher Rolle');
select throws_ok($$select public.svc_create_account('00000000-0000-4000-b000-000000000005', '00000000-0000-4000-b000-0000000000a2',
  'neu2@muster-retail.test', 'Ohne Rolle', true, null, null, null, null)$$, '22023', null,
  'Konto ohne Mitarbeiter braucht eine Rolle (E67)');
select lives_ok($$select public.svc_create_account('00000000-0000-4000-b000-000000000005', '00000000-0000-4000-b000-0000000000a2',
  'neu2@muster-retail.test', 'Sven Shopleiter', true, null, 'shop_manager', null, '00000000-0000-4000-d000-000000000003')$$,
  'Regionalleiter lädt ein Konto mit der Rolle Shopleiter ein');
reset role;

select is((select must_change_password and temp_password_expires_at is not null from public.profiles where id = '00000000-0000-4000-b000-0000000000a1'),
  true, 'neues Konto hat ein temporäres Passwort (E18)');
select is((select invited_at is not null and temp_password_expires_at is null from public.profiles where id = '00000000-0000-4000-b000-0000000000a2'),
  true, 'eingeladenes Konto wartet auf die Einladung');
select is((select full_name from public.profiles where id = '00000000-0000-4000-b000-0000000000a1'), 'Tina Test',
  'Kontoname kommt vom Mitarbeiter');

-- Automatische Rolle (E66): Pool → keine Rolle, Filiale → Rolle, Wechsel → wandert mit
select is_empty($$select 1 from public.role_assignments where profile_id = '00000000-0000-4000-b000-0000000000a1' and deleted_at is null$$,
  'Pool-Mitarbeiter bekommt keine Filialrolle');
set local role authenticated;
select pg_temp.als('000000000005');
select public.update_employee(id, first_name, last_name, personnel_number, email, phone, entry_date, exit_date,
  '00000000-0000-4000-d000-000000000003', null) from public.employees where personnel_number = 'T-001';
reset role;
select results_eq($$select location_id from public.role_assignments where profile_id = '00000000-0000-4000-b000-0000000000a1'
  and role = 'shop_employee' and deleted_at is null$$, $$values ('00000000-0000-4000-d000-000000000003'::uuid)$$,
  'Verankerung an einer Filiale gibt dort die Rolle Shop-Mitarbeiter');
set local role authenticated;
select pg_temp.als('000000000005');
select public.update_employee(id, first_name, last_name, personnel_number, email, phone, entry_date, exit_date,
  '00000000-0000-4000-d000-000000000006', null) from public.employees where personnel_number = 'T-001';
reset role;
select results_eq($$select location_id from public.role_assignments where profile_id = '00000000-0000-4000-b000-0000000000a1'
  and role = 'shop_employee' and deleted_at is null$$, $$values ('00000000-0000-4000-d000-000000000006'::uuid)$$,
  'die Rolle wandert beim Filialwechsel mit');

-- Konto verwalten: Rang und Ast
set local role authenticated;
select pg_temp.als('000000000005');
select lives_ok($$select public.check_account_manage('00000000-0000-4000-b000-0000000000a1')$$, 'Regionalleiter verwaltet Konten im Ast');
select throws_ok($$select public.check_account_manage('00000000-0000-4000-b000-000000000004')$$, '42501', null,
  'Regionalleiter verwaltet den Verkaufsleiter nicht');
select throws_ok($$select public.check_account_manage('00000000-0000-4000-b000-000000000005')$$, '42501', null,
  'niemand verwaltet das eigene Konto');
select throws_ok($$select public.check_account_manage('00000000-0000-4000-b000-000000000003')$$, '42501', null,
  'Regionalleiter Ost verwaltet kein Konto in Region Mitte');

-- Austritt sperrt den Login (E69)
select lives_ok($$select public.set_employee_active(id, false) from public.employees where personnel_number = 'T-001'$$,
  'Regionalleiter deaktiviert den Mitarbeiter');
reset role;
select is_empty($$select 1 from public.role_assignments where profile_id = '00000000-0000-4000-b000-0000000000a1' and deleted_at is null$$,
  'mit der Deaktivierung endet die Rolle');
update public.profiles set must_change_password = false where id = '00000000-0000-4000-b000-0000000000a1';
set local role authenticated;
select pg_temp.als('0000000000a1');
select is(app.current_company_id(), null, 'deaktivierter Mitarbeiter: Konto ist nicht mehr aktiv');
select pg_temp.als('000000000009');
select is_empty('select 1 from public.employees', 'ausgetretener Mitarbeiter sieht nichts mehr');
reset role;

-- Letzter Company Admin bleibt geschützt, auch über den Mitarbeiter
insert into public.employees (company_id, profile_id, first_name, last_name, entry_date, org_unit_id)
values ('00000000-0000-4000-a000-0000000000ff', '00000000-0000-4000-b000-0000000000ff', 'Fritz', 'Fremd', '2024-01-01',
  (select id from public.org_units where company_id = '00000000-0000-4000-a000-0000000000ff' and parent_id is null));
set local role authenticated;
select pg_temp.als('0000000000ff');
select throws_ok($$select public.set_employee_active(id, false) from public.employees where profile_id = auth.uid()$$,
  'P0001', null, 'der letzte Company Admin kann sich nicht über den Mitarbeiter sperren');

-- Mandantentrennung und Sollarbeitszeit
select results_eq('select count(*)::int from public.employees', array[2], 'fremder Admin sieht nur die eigenen Mitarbeiter');
select pg_temp.als('000000000002');
select lives_ok('select public.set_weekly_hours(41)', 'Company Admin ändert die Sollarbeitszeit');
select pg_temp.als('000000000004');
select throws_ok('select public.set_weekly_hours(40)', '42501', null, 'Verkaufsleiter ändert die Sollarbeitszeit nicht');
reset role;

-- Support mit Freigabe: liest, ändert nichts
set local role authenticated;
select pg_temp.als('000000000002');
select public.grant_support_access(1);
select pg_temp.als('000000000001');
select public.start_support_session('00000000-0000-4000-a000-000000000001');
select isnt_empty('select 1 from public.employees', 'Support sieht die Mitarbeiter');
select throws_ok($$select public.set_employee_active('00000000-0000-4000-f000-000000000001', false)$$, '42501', null,
  'Support ändert keine Mitarbeiter');
reset role;

select * from finish();
rollback;
