-- RLS-Tests Etappe 1: Company Admin, Support-Freigabe (nur lesen), Passwortwechsel-Zwang,
-- letzter Company Admin, Logo-Speicher, serverseitige Funktionen.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

-- Testdaten: zweiter Mandant mit eigenem Company Admin --------------------------------
insert into public.companies (id, name) values ('00000000-0000-4000-a000-0000000000ff', 'Fremd AG');
insert into auth.users (id, aud, role, email) values
  ('00000000-0000-4000-b000-0000000000ff', 'authenticated', 'authenticated', 'fremd@fremd.test');
insert into public.profiles (id, company_id, full_name, email)
values ('00000000-0000-4000-b000-0000000000ff', '00000000-0000-4000-a000-0000000000ff', 'Fritz Fremd', 'fremd@fremd.test');
insert into public.role_assignments (company_id, profile_id, role, org_unit_id)
values ('00000000-0000-4000-a000-0000000000ff', '00000000-0000-4000-b000-0000000000ff', 'company_admin',
  (select id from public.org_units where company_id = '00000000-0000-4000-a000-0000000000ff' and parent_id is null));

create function pg_temp.als(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
-- Kurzformen
-- …0002 = Andrea Admin (Company Admin Muster Retail AG)
-- …0003 = Rita Reset (Benutzerin ohne Rolle, Muster Retail AG)
-- …0001 = Paula Plattform (Platform Admin)

-- Company Admin ------------------------------------------------------------------------
set local role authenticated;
select pg_temp.als('00000000-0000-4000-b000-000000000002');
select lives_ok($$update public.companies set name = 'Muster Retail AG (neu)' where id = '00000000-0000-4000-a000-000000000001'$$,
  'Company Admin ändert den Firmennamen');
update public.companies set name = 'Gekapert' where id = '00000000-0000-4000-a000-0000000000ff';
select is_empty($$select 1 from public.role_assignments where company_id <> '00000000-0000-4000-a000-000000000001'$$, 'Company Admin sieht nur Rollen des eigenen Mandanten');
select throws_ok('select public.grant_support_access(5)', '22023', null, 'ungültige Freigabedauer wird abgelehnt');
select lives_ok('select public.grant_support_access(24, ''Ticket 42'')', 'Company Admin erteilt eine Freigabe für 1 Tag');
select throws_ok('select public.grant_support_access(1)', 'P0001', null, 'zweite gleichzeitige Freigabe wird abgelehnt');
select throws_ok('select public.start_support_session(''00000000-0000-4000-a000-000000000001'')', '42501', null,
  'Company Admin kann keinen Support-Zugriff starten');
select throws_ok($$select public.svc_create_company(auth.uid(), 'X', auth.uid(), 'X', 'x@x.test')$$, '42501', null,
  'Serverfunktionen sind für Benutzer gesperrt');
reset role;
select is((select name from public.companies where id = '00000000-0000-4000-a000-0000000000ff'), 'Fremd AG',
  'fremder Mandant bleibt unverändert');

-- Benutzerin ohne Rolle -------------------------------------------------------------------
set local role authenticated;
select pg_temp.als('00000000-0000-4000-b000-000000000003');
update public.companies set name = 'Nicht erlaubt';
select results_eq('select email from public.profiles', $$values ('reset@muster-retail.test'::text)$$,
  'ohne Rolle: nur das eigene Profil sichtbar');
select throws_ok('select public.grant_support_access(1)', '42501', null, 'ohne Rolle: keine Freigabe möglich');
select is_empty('select 1 from public.support_grants', 'ohne Rolle: Freigaben unsichtbar');
reset role;
select is((select name from public.companies where id = '00000000-0000-4000-a000-000000000001'), 'Muster Retail AG (neu)',
  'ohne Rolle: Firmenname nicht änderbar');

-- Platform Admin ohne Support-Sitzung --------------------------------------------------------
set local role authenticated;
select pg_temp.als('00000000-0000-4000-b000-000000000001');
select results_eq('select email from public.profiles', $$values ('plattform@storeforce.test'::text)$$,
  'Platform Admin ohne Sitzung sieht keine Mandantenprofile');
select ok(exists (select 1 from public.support_grants where company_id = '00000000-0000-4000-a000-000000000001' and revoked_at is null), 'Platform Admin sieht, dass eine Freigabe besteht');
select throws_ok('select public.start_support_session(''00000000-0000-4000-a000-0000000000ff'')', 'P0001', null,
  'ohne Freigabe kein Support-Zugriff');
select throws_ok($$update public.companies set logo_path = 'x' where id = '00000000-0000-4000-a000-000000000001'$$, '42501', null,
  'Platform Admin ändert kein Logo');
select lives_ok($$update public.companies set status = 'suspended' where id = '00000000-0000-4000-a000-0000000000ff'$$,
  'Platform Admin sperrt einen Mandanten');

-- Platform Admin mit Support-Sitzung: nur lesen ------------------------------------------------
select lives_ok('select public.start_support_session(''00000000-0000-4000-a000-000000000001'')', 'Support-Zugriff startet mit Freigabe');
select ok((select count(*) from public.profiles where company_id = '00000000-0000-4000-a000-000000000001') >= 2,
  'Support sieht die Profile des Mandanten');
select throws_ok($$update public.profiles set full_name = 'X' where company_id is not null$$, '42501', null,
  'Support ändert keine Profile');
select throws_ok('select public.grant_support_access(168)', '42501', null, 'Support erteilt sich keine Freigabe');
select is_empty('select 1 from public.profiles where company_id = ''00000000-0000-4000-a000-0000000000ff''',
  'Support sieht keine anderen Mandanten');
reset role;
select ok(exists (select 1 from public.audit_log where action = 'support_sessions.insert'
  and actor_id = '00000000-0000-4000-b000-000000000001'), 'Start des Support-Zugriffs ist protokolliert');

-- Company Admin widerruft: Support-Zugriff endet sofort ------------------------------------------
set local role authenticated;
select pg_temp.als('00000000-0000-4000-b000-000000000002');
select lives_ok($$select public.revoke_support_grant((select id from public.support_grants where revoked_at is null))$$,
  'Company Admin widerruft die Freigabe');
select pg_temp.als('00000000-0000-4000-b000-000000000001');
select is_empty('select 1 from public.profiles where company_id is not null', 'nach Widerruf sieht der Support nichts mehr');
reset role;

-- Passwortwechsel-Zwang: keine Mandantendaten ------------------------------------------------
update public.profiles set must_change_password = true where id = '00000000-0000-4000-b000-000000000002';
set local role authenticated;
select pg_temp.als('00000000-0000-4000-b000-000000000002');
select is_empty('select 1 from public.companies', 'mit Änderungszwang keine Mandantendaten');
select throws_ok('select public.grant_support_access(1)', '42501', null, 'mit Änderungszwang keine Admin-Rechte');
reset role;
update public.profiles set must_change_password = false where id = '00000000-0000-4000-b000-000000000002';

-- Letzter Company Admin ---------------------------------------------------------------------
select throws_ok($$update public.role_assignments set deleted_at = now() where profile_id = '00000000-0000-4000-b000-000000000002'$$,
  'P0001', null, 'letzter Company Admin kann nicht entfernt werden');
select throws_ok($$update public.profiles set status = 'deactivated' where id = '00000000-0000-4000-b000-000000000002'$$,
  'P0001', null, 'letzter Company Admin kann nicht deaktiviert werden');

-- Logo-Speicher ------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.als('00000000-0000-4000-b000-000000000002');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('company-logos', '00000000-0000-4000-a000-000000000001/logo.png')$$,
  'Company Admin lädt ein Logo in den eigenen Ordner');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('company-logos', '00000000-0000-4000-a000-0000000000ff/logo.png')$$,
  '42501', null, 'kein Logo in den Ordner eines fremden Mandanten');
reset role;

select * from finish();
rollback;
