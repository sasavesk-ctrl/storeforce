-- RLS-Tests Etappe 2: Organisationsbaum, Standorte, Rolle × Knoten – pro Rolle mit Gegenproben.
-- Konten (seed.sql): …b002 Company Admin · …b004 Verkaufsleiter (Wurzel) · …b005 Regionalleiter Ost
-- · …b006 Shopleiter ZH-BHF + ZH-OER · …b007 Shop-Mitarbeiterin ZH-BHF · …b008 ohne Rolle
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

create function pg_temp.als(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-b000-' || p_user, 'role', 'authenticated')::text, true);
$$;

-- Zweiter Mandant für die Mandantentrennung
insert into public.companies (id, name) values ('00000000-0000-4000-a000-0000000000ff', 'Fremd AG');
insert into auth.users (id, aud, role, email) values
  ('00000000-0000-4000-b000-0000000000ff', 'authenticated', 'authenticated', 'fremd@fremd.test');
insert into public.profiles (id, company_id, full_name, email)
values ('00000000-0000-4000-b000-0000000000ff', '00000000-0000-4000-a000-0000000000ff', 'Fritz Fremd', 'fremd@fremd.test');
insert into public.role_assignments (company_id, profile_id, role, org_unit_id)
values ('00000000-0000-4000-a000-0000000000ff', '00000000-0000-4000-b000-0000000000ff', 'company_admin',
  (select id from public.org_units where company_id = '00000000-0000-4000-a000-0000000000ff' and parent_id is null));

select is_empty($$select 1 from public.companies c where not exists (select 1 from public.org_units u where u.company_id = c.id and u.parent_id is null)$$,
  'jedes Unternehmen hat automatisch eine Wurzel');

-- Erwartete Anzahl Standorte im Ast Region Ost (unabhängig von lokalen Änderungen)
create temp table erwartet as
  select count(*)::int as ost from public.locations l join public.org_units u on u.id = l.org_unit_id
  where u.path operator(extensions.<@) (select path from public.org_units where id = '00000000-0000-4000-c000-000000000001');
grant select on erwartet to authenticated;

-- Regionalleiter Ost: Ast lesen, Struktur nicht ändern, Shopleiter vergeben ---------------
set local role authenticated;
select pg_temp.als('000000000005');
select results_eq('select count(*)::int from public.locations', 'select ost from erwartet', 'Regionalleiter sieht genau die Standorte der Region Ost');
select isnt_empty($$select 1 from public.org_units where parent_id is null$$, 'Regionalleiter sieht den Pfad nach oben (Wurzel)');
select is_empty($$select 1 from public.org_units where id = '00000000-0000-4000-c000-000000000002'$$, 'Regionalleiter sieht Region Mitte nicht');
select throws_ok($$select public.create_org_unit('00000000-0000-4000-c000-000000000001', 'Neues Team')$$, '42501', null,
  'Regionalleiter legt keine Einheiten an');
select throws_ok($$select public.create_location('00000000-0000-4000-c000-000000000011', 'Neu', 'ZH-NEU', 'ZH')$$, '42501', null,
  'Regionalleiter legt keine Standorte an');
select lives_ok($$select public.assign_role('00000000-0000-4000-b000-000000000008', 'shop_manager', null, '00000000-0000-4000-d000-000000000003')$$,
  'Regionalleiter vergibt Shopleiter im eigenen Ast');
select throws_ok($$select public.assign_role('00000000-0000-4000-b000-000000000008', 'shop_manager', null, '00000000-0000-4000-d000-000000000007')$$,
  '42501', null, 'Regionalleiter vergibt keine Rolle ausserhalb des Asts');
select throws_ok($$select public.assign_role('00000000-0000-4000-b000-000000000008', 'regional_manager', '00000000-0000-4000-c000-000000000011')$$,
  '42501', null, 'Regionalleiter vergibt keine gleich hohe Rolle');
select throws_ok($$select public.assign_role('00000000-0000-4000-b000-000000000008', 'shop_manager', '00000000-0000-4000-c000-000000000011')$$,
  'P0001', null, 'Shopleiter an einer Einheit wird abgelehnt (passende Knotenart)');
reset role;

-- Shopleiter: eigener Pfad, keine Rollenvergabe, Bereichswähler -------------------------
set local role authenticated;
select pg_temp.als('000000000006');
select results_eq('select count(*)::int from public.locations', array[2], 'Shopleiter sieht nur seine 2 Filialen');
select results_eq('select count(*)::int from public.org_units', array[3], 'Shopleiter sieht den Pfad: Team Zürich, Region Ost, Wurzel');
select throws_ok($$select public.assign_role('00000000-0000-4000-b000-000000000008', 'shop_manager', null, '00000000-0000-4000-d000-000000000001')$$,
  '42501', null, 'Shopleiter vergibt keine Rollen');
select throws_ok($$select public.set_location_active('00000000-0000-4000-d000-000000000001', false)$$, '42501', null,
  'Shopleiter deaktiviert seinen Standort nicht');
select lives_ok($$select public.set_my_scope(null, '00000000-0000-4000-d000-000000000002')$$, 'Shopleiter wählt seine zweite Filiale');
select throws_ok($$select public.set_my_scope(null, '00000000-0000-4000-d000-000000000003')$$, '42501', null,
  'fremde Filiale als Bereich wird abgelehnt');
reset role;
select is((select scope_location_id::text from public.profiles where id = '00000000-0000-4000-b000-000000000006'),
  '00000000-0000-4000-d000-000000000002', 'gewählter Bereich ist gespeichert');

-- Shop-Mitarbeiterin: keine Organisation, nur der eigene Standort ------------------------
set local role authenticated;
select pg_temp.als('000000000007');
select is_empty('select 1 from public.org_units', 'Shop-Mitarbeiterin sieht keine Organisation');
select results_eq('select short_code from public.locations', $$values ('ZH-BHF'::text)$$, 'Shop-Mitarbeiterin sieht nur ihren Standort');
reset role;

-- Konto ohne Rolle: sieht nichts --------------------------------------------------------
set local role authenticated;
select pg_temp.als('000000000008');
-- (hat inzwischen Shopleiter ZH-ALT vom Regionalleiter erhalten)
select results_eq('select short_code from public.locations', $$values ('ZH-ALT'::text)$$, 'neue Zuweisung wirkt sofort');
reset role;

-- Company Admin: Ebenentypen und Rollenbezeichnungen ------------------------------------
set local role authenticated;
select pg_temp.als('000000000002');
select lives_ok($$insert into public.role_labels (company_id, role, label) values ('00000000-0000-4000-a000-000000000001', 'shop_manager', 'Filialleiter')$$,
  'Company Admin benennt eine Rolle um');
select lives_ok($$insert into public.level_types (company_id, name, sort) values ('00000000-0000-4000-a000-000000000001', 'Subteam', 3)$$,
  'Company Admin legt einen Ebenentyp an');
select throws_ok($$select public.revoke_role((select id from public.role_assignments where role = 'company_admin' and profile_id = auth.uid()))$$,
  'P0001', null, 'letzter Company Admin kann nicht entzogen werden');
select is_empty($$select 1 from public.org_units where company_id = '00000000-0000-4000-a000-0000000000ff'$$,
  'Company Admin sieht keine Einheiten eines fremden Unternehmens');
reset role;

-- Verkaufsleiter: Struktur im Ast ---------------------------------------------------------
set local role authenticated;
select pg_temp.als('000000000004');
select throws_ok($$insert into public.role_labels (company_id, role, label) values ('00000000-0000-4000-a000-000000000001', 'sales_manager', 'Chef')$$,
  '42501', null, 'Verkaufsleiter ändert keine Rollenbezeichnungen');
select throws_ok($$insert into public.level_types (company_id, name) values ('00000000-0000-4000-a000-000000000001', 'Bezirk')$$,
  '42501', null, 'Verkaufsleiter legt keine Ebenentypen an');
select lives_ok($$select public.create_org_unit((select id from public.org_units where parent_id is null and company_id = '00000000-0000-4000-a000-000000000001'), 'Region Süd', '00000000-0000-4000-e000-000000000001')$$,
  'Verkaufsleiter legt eine Region an');
select lives_ok($$select public.create_location('00000000-0000-4000-c000-000000000002', 'Aarau Bahnhof', 'ag-bhf', 'AG')$$,
  'Verkaufsleiter legt einen Standort an');
select results_eq($$select short_code from public.locations where name = 'Aarau Bahnhof'$$, $$values ('AG-BHF'::text)$$, 'Kürzel wird gross geschrieben');
select throws_ok($$select public.create_location('00000000-0000-4000-c000-000000000002', 'Doppelt', 'ZH-BHF', 'ZH')$$, 'P0001', null,
  'doppeltes Kürzel wird abgelehnt');
select throws_ok($$select public.move_org_unit('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-c000-000000000012')$$, 'P0001', null,
  'Einheit kann nicht in den eigenen Ast verschoben werden');
select throws_ok($$select public.set_org_unit_active('00000000-0000-4000-c000-000000000003', false)$$, 'P0001', null,
  'Einheit mit aktivem Inhalt kann nicht deaktiviert werden');
select lives_ok($$select public.move_org_unit('00000000-0000-4000-c000-000000000011', '00000000-0000-4000-c000-000000000002')$$,
  'Verkaufsleiter verschiebt Team Zürich nach Region Mitte');
select lives_ok($$select public.assign_role('00000000-0000-4000-b000-000000000008', 'regional_manager', '00000000-0000-4000-c000-000000000003')$$,
  'Verkaufsleiter vergibt Regionalleiter');
select throws_ok($$select public.assign_role('00000000-0000-4000-b000-000000000008', 'sales_manager', '00000000-0000-4000-c000-000000000003')$$,
  '42501', null, 'Verkaufsleiter vergibt keinen Verkaufsleiter');
reset role;

select ok(app.location_path('00000000-0000-4000-d000-000000000001') operator(extensions.<@)
  (select path from public.org_units where id = '00000000-0000-4000-c000-000000000002'),
  'nach dem Verschieben liegt ZH-BHF im Pfad der Region Mitte');

-- Regionalleiter Ost sieht Team Zürich nach dem Verschieben nicht mehr
set local role authenticated;
select pg_temp.als('000000000005');
select is_empty($$select 1 from public.locations where org_unit_id = '00000000-0000-4000-c000-000000000011'$$,
  'Ast des Regionalleiters folgt der Umorganisation (Team Zürich nicht mehr sichtbar)');
reset role;

-- Support mit Freigabe: liest, ändert nichts ----------------------------------------------
set local role authenticated;
select pg_temp.als('000000000002');
select public.grant_support_access(1);
select pg_temp.als('000000000001');
select public.start_support_session('00000000-0000-4000-a000-000000000001');
select isnt_empty('select 1 from public.org_units', 'Support sieht den Baum');
select throws_ok($$select public.create_org_unit('00000000-0000-4000-c000-000000000001', 'X')$$, '42501', null,
  'Support legt keine Einheiten an');
reset role;

select * from finish();
rollback;
