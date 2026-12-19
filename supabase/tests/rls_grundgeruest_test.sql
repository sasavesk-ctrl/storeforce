-- RLS-Grundtests Etappe 0: Mandantentrennung und Standard "kein Zugriff"
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- Zweiter Mandant mit eigenem Benutzer (nur innerhalb dieser Transaktion)
insert into public.companies (id, name) values ('00000000-0000-4000-a000-0000000000ff', 'Fremd AG');
insert into auth.users (id, aud, role, email) values
  ('00000000-0000-4000-b000-0000000000ff', 'authenticated', 'authenticated', 'fremd@fremd.test');
insert into public.profiles (id, company_id, full_name, email)
values ('00000000-0000-4000-b000-0000000000ff', '00000000-0000-4000-a000-0000000000ff', 'Fritz Fremd', 'fremd@fremd.test');

-- Anonym ---------------------------------------------------------------------
set local role anon;
select throws_ok('select count(*) from public.companies', '42501', null, 'anon: kein Zugriff auf companies');
select throws_ok('select count(*) from public.profiles', '42501', null, 'anon: kein Zugriff auf profiles');
select throws_ok('select count(*) from public.audit_log', '42501', null, 'anon: kein Zugriff auf audit_log');
reset role;

-- Company Admin der Muster Retail AG ----------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-b000-000000000002","role":"authenticated"}', true);
select results_eq('select id::text from public.companies', $$values ('00000000-0000-4000-a000-000000000001'::text)$$, 'sieht nur den eigenen Mandanten');
select results_eq('select email from public.profiles order by email', $$values ('admin@muster-retail.test'::text), ('reset@muster-retail.test'::text)$$, 'sieht nur Profile des eigenen Unternehmens');
select throws_ok('select count(*) from public.audit_log', '42501', null, 'kein direkter Zugriff aufs Audit-Log');
select throws_ok($$update public.companies set status = 'suspended'$$, '42501', null, 'darf den Status des Mandanten nicht ändern');
select throws_ok($$update public.profiles set is_platform_admin = true$$, '42501', null, 'darf sich nicht zum Platform Admin machen');
reset role;

-- Benutzer des fremden Mandanten ---------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-b000-0000000000ff","role":"authenticated"}', true);
select results_eq('select id::text from public.companies', $$values ('00000000-0000-4000-a000-0000000000ff'::text)$$, 'Fremd AG sieht Muster Retail AG nicht');
reset role;

-- Gesperrter Mandant: Benutzer sieht seinen Mandanten nicht mehr ----------------------
update public.companies set status = 'suspended' where id = '00000000-0000-4000-a000-0000000000ff';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-b000-0000000000ff","role":"authenticated"}', true);
select is_empty('select 1 from public.companies', 'gesperrter Mandant ist unsichtbar');
reset role;

-- Platform Admin: sieht Mandanten (Verwaltungsdaten), aber keine fremden Profile ---------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-b000-000000000001","role":"authenticated"}', true);
select ok((select count(*) from public.companies) >= 2, 'Platform Admin sieht alle Mandanten');
select results_eq('select email from public.profiles', $$values ('plattform@storeforce.test'::text)$$, 'Platform Admin sieht keine Profile der Mandanten');
reset role;

select * from finish();
rollback;
