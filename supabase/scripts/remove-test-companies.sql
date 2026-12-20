-- Nur für die lokale Entwicklung: entfernt Testmandate, die der Browser-Test
-- e2e/plattform.spec.ts anlegt (Company Admins mit E-Mail @testmode.test).
--
-- Bewusst KEINE Migration: Mandate werden in storeforce nie gelöscht, nur gesperrt
-- (Konzept 01/03). Ein echtes Löschen mit Datenschutz-Regeln ist eine eigene, spätere
-- Produktentscheidung.
--
-- Aufruf: docker exec -i supabase_db_storeforce psql -U postgres -v ON_ERROR_STOP=1 < supabase/scripts/remove-test-companies.sql
-- (läuft auch automatisch am Ende der Playwright-Tests, siehe e2e/global-teardown.ts)

begin;

-- Schutz- und Audit-Trigger (z. B. „letzter Admin bleibt“) gelten hier nicht.
set local session_replication_role = replica;

create temp table doomed on commit drop as
select c.id
from public.companies c
where c.id <> '00000000-0000-4000-a000-000000000001' -- Demo-Mandant aus seed.sql
  and exists (select 1 from public.profiles p where p.company_id = c.id)
  and not exists (
    select 1 from public.profiles p
    where p.company_id = c.id and p.email not like '%@testmode.test'
  );

create temp table doomed_users on commit drop as
select p.id from public.profiles p where p.company_id in (select id from doomed);

delete from public.shifts where company_id in (select id from doomed);
delete from public.plan_weeks where company_id in (select id from doomed);
delete from public.shift_templates where company_id in (select id from doomed);
delete from public.location_exception_hours where company_id in (select id from doomed);
delete from public.location_exceptions where company_id in (select id from doomed);
delete from public.opening_hours where company_id in (select id from doomed);
delete from public.opening_hour_sets where company_id in (select id from doomed);
delete from public.employment_terms where company_id in (select id from doomed);
delete from public.employees where company_id in (select id from doomed);
delete from public.role_assignments where company_id in (select id from doomed);
delete from public.support_sessions where company_id in (select id from doomed);
delete from public.support_grants where company_id in (select id from doomed);
delete from public.role_labels where company_id in (select id from doomed);
delete from public.locations where company_id in (select id from doomed);
delete from public.org_units where company_id in (select id from doomed);
delete from public.level_types where company_id in (select id from doomed);
delete from public.profiles where company_id in (select id from doomed);
delete from public.audit_log where company_id in (select id from doomed);
delete from storage.objects
where bucket_id = 'company-logos' and split_part(name, '/', 1) in (select id::text from doomed);
delete from auth.users where id in (select id from doomed_users);
delete from public.companies where id in (select id from doomed);

select count(*) as "Testmandate entfernt" from doomed;

commit;
