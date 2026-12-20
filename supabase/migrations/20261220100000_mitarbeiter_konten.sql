-- storeforce – Etappe 3: Mitarbeiter & Konten
-- Mitarbeiter mit Verankerung (E7, E20), Anstellung mit Historie (E19, E68), Konten mit
-- temporärem Passwort oder Einladung (E18), Shop-Mitarbeiter-Rolle aus der Verankerung (E66),
-- Login endet mit dem Austritt (E69), Verschieben nur mit Recht an beiden Knoten (E70).

-- Hilfsfunktionen -------------------------------------------------------------------

-- Heutiges Datum in der Zeitzone des Markts (E4)
create function app.today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Zurich')::date
$$;

-- Serverseitige Abläufe (Service-Key) handeln im Namen des auslösenden Benutzers. Damit gelten
-- dieselben Rechteprüfungen wie bei Aufrufen aus der App. Nur für security-definer-Funktionen.
create function app.act_as(p_actor uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_actor, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_actor::text, true);
  perform set_config('app.actor_id', p_actor::text, true);
end $$;
revoke all on function app.act_as(uuid) from public;

-- Sollarbeitszeit pro Woche für 100 % (Block 3) --------------------------------------
alter table public.companies
  add column weekly_hours numeric(4, 1) not null default 42 check (weekly_hours between 1 and 60);

-- Konto: Einladung offen? -----------------------------------------------------------
alter table public.profiles add column invited_at timestamptz;

-- Mitarbeiter (E16, E20, E7) -----------------------------------------------------------
create type public.employment_kind as enum ('salaried', 'hourly');

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  profile_id uuid unique references public.profiles (id) on delete restrict,
  first_name text not null check (length(trim(first_name)) between 1 and 100),
  last_name text not null check (length(trim(last_name)) between 1 and 100),
  personnel_number text check (personnel_number is null or length(trim(personnel_number)) between 1 and 30),
  email text check (email is null or (length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  phone text check (phone is null or length(trim(phone)) between 3 and 40),
  entry_date date not null,
  exit_date date,
  location_id uuid references public.locations (id) on delete restrict,
  org_unit_id uuid references public.org_units (id) on delete restrict,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Verankerung: Hauptstandort oder Pool an einer Einheit (E7)
  constraint employees_anchor check ((location_id is null) <> (org_unit_id is null)),
  constraint employees_dates check (exit_date is null or exit_date >= entry_date)
);
comment on table public.employees is 'Mitarbeiter (werden eingeplant). Nie löschen, nur deaktivieren.';
create unique index employees_number_unique on public.employees (company_id, upper(personnel_number))
  where personnel_number is not null;
create index employees_company_idx on public.employees (company_id);
create index employees_location_idx on public.employees (location_id);
create index employees_unit_idx on public.employees (org_unit_id);

create trigger employees_updated_at before update on public.employees
  for each row execute function app.set_updated_at();
create trigger employees_audit after insert or update or delete on public.employees
  for each row execute function app.audit_row();

-- Verankerung und Konto gehören zum selben Unternehmen
create function app.validate_employee() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.location_id is not null
     and not exists (select 1 from public.locations l where l.id = new.location_id and l.company_id = new.company_id) then
    raise exception 'Standort gehört zu einem anderen Unternehmen' using errcode = 'P0001';
  end if;
  if new.org_unit_id is not null
     and not exists (select 1 from public.org_units u where u.id = new.org_unit_id and u.company_id = new.company_id) then
    raise exception 'Einheit gehört zu einem anderen Unternehmen' using errcode = 'P0001';
  end if;
  if new.profile_id is not null
     and not exists (select 1 from public.profiles p where p.id = new.profile_id and p.company_id = new.company_id) then
    raise exception 'Konto gehört zu einem anderen Unternehmen' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger employees_validate before insert or update on public.employees
  for each row execute function app.validate_employee();

-- Anstellung mit Historie (E19, E68) ------------------------------------------------------
create table public.employment_terms (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  employee_id uuid not null references public.employees (id) on delete restrict,
  valid_from date not null,
  kind public.employment_kind not null,
  pensum_pct numeric(4, 1),
  min_hours_month numeric(5, 1),
  max_hours_month numeric(5, 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint employment_terms_unique unique (employee_id, valid_from),
  constraint employment_terms_fields check (
    (kind = 'salaried' and pensum_pct > 0 and pensum_pct <= 100
      and min_hours_month is null and max_hours_month is null)
    or (kind = 'hourly' and pensum_pct is null
      and (min_hours_month is null or min_hours_month between 0 and 300)
      and (max_hours_month is null or max_hours_month between 1 and 300)
      and (min_hours_month is null or max_hours_month is null or min_hours_month <= max_hours_month))
  )
);
comment on table public.employment_terms is 'Anstellung (Art, Pensum) ab Datum. Nur der jüngste Eintrag ist änderbar (E68).';
create index employment_terms_employee_idx on public.employment_terms (employee_id, valid_from desc);

create trigger employment_terms_updated_at before update on public.employment_terms
  for each row execute function app.set_updated_at();
create trigger employment_terms_audit after insert or update or delete on public.employment_terms
  for each row execute function app.audit_row();

-- Fortschreiben statt ändern: nur der jüngste Eintrag ist änderbar, neue kommen ans Ende.
-- Ausnahme: Der erste Eintrag folgt dem Eintrittsdatum (app.term_sync, nur aus update_employee).
create function app.guard_employment_term() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_sync boolean := coalesce(current_setting('app.term_sync', true), '') = 'on';
begin
  if tg_op in ('UPDATE', 'DELETE') and not v_sync and exists (
    select 1 from public.employment_terms t
    where t.employee_id = old.employee_id and t.valid_from > old.valid_from
  ) then
    raise exception 'Ältere Anstellungen sind gesperrt' using errcode = 'P0001', hint = 'term_locked';
  end if;
  if tg_op = 'DELETE' then
    if not exists (select 1 from public.employment_terms t where t.employee_id = old.employee_id and t.id <> old.id) then
      raise exception 'Mindestens eine Anstellung nötig' using errcode = 'P0001', hint = 'last_term';
    end if;
    return old;
  end if;

  new.company_id := (select e.company_id from public.employees e where e.id = new.employee_id);
  if not v_sync and exists (
    select 1 from public.employment_terms t
    where t.employee_id = new.employee_id and t.valid_from >= new.valid_from
      and (tg_op = 'INSERT' or t.id <> old.id)
  ) then
    raise exception 'Neue Anstellungen gelten nach der letzten' using errcode = 'P0001', hint = 'term_not_latest';
  end if;
  if new.valid_from < (select e.entry_date from public.employees e where e.id = new.employee_id) then
    raise exception 'Anstellung beginnt vor dem Eintritt' using errcode = 'P0001', hint = 'term_before_entry';
  end if;
  return new;
end $$;
create trigger employment_terms_guard before insert or update or delete on public.employment_terms
  for each row execute function app.guard_employment_term();

-- Login endet mit dem Austritt (E69) --------------------------------------------------------
create function app.employee_blocks_login(p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.employees e
    where e.profile_id = p_profile
      and (not e.active or (e.exit_date is not null and e.exit_date < app.today()))
  )
$$;

-- Die zentrale „Ist aktiv?“-Prüfung (Login, App, RLS) berücksichtigt den Mitarbeiter.
create or replace function app.current_company_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.company_id
  from public.profiles p
  join public.companies c on c.id = p.company_id
  where p.id = auth.uid()
    and p.status = 'active'
    and c.status = 'active'
    and not p.must_change_password
    and not app.employee_blocks_login(p.id)
$$;

create or replace function app.active_company_admins(p_company uuid, p_without_profile uuid default null) returns integer
language sql stable security definer set search_path = '' as $$
  select count(distinct r.profile_id)::integer
  from public.role_assignments r
  join public.profiles p on p.id = r.profile_id
  where r.company_id = p_company
    and r.role = 'company_admin'
    and app.assignment_active(r)
    and p.status = 'active'
    and not app.employee_blocks_login(p.id)
    and (p_without_profile is null or r.profile_id <> p_without_profile)
$$;

-- Der letzte Company Admin darf nicht über seinen Mitarbeiter gesperrt werden (Block 2, Regel 4)
create function app.assert_keeps_company_admin(p_company uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_profile is not null
     and exists (
       select 1 from public.role_assignments r
       where r.profile_id = p_profile and r.role = 'company_admin' and app.assignment_active(r)
     )
     and app.active_company_admins(p_company, p_profile) = 0 then
    raise exception 'Der letzte aktive Company Admin kann nicht gesperrt werden'
      using errcode = 'P0001', hint = 'last_company_admin';
  end if;
end $$;

-- Shop-Mitarbeiter-Rolle aus der Verankerung (E66) ---------------------------------------
create function app.sync_shop_employee_role() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_target uuid;
begin
  if tg_op = 'UPDATE' and old.profile_id is not null and old.profile_id is distinct from new.profile_id then
    update public.role_assignments set deleted_at = now()
      where profile_id = old.profile_id and role = 'shop_employee' and deleted_at is null;
  end if;
  if new.profile_id is null then
    return new;
  end if;
  v_target := case
    when new.active and (new.exit_date is null or new.exit_date >= app.today()) then new.location_id
  end;
  update public.role_assignments set deleted_at = now()
    where profile_id = new.profile_id and role = 'shop_employee' and deleted_at is null
      and location_id is distinct from v_target;
  if v_target is not null and not exists (
    select 1 from public.role_assignments r
    where r.profile_id = new.profile_id and r.role = 'shop_employee' and r.location_id = v_target and r.deleted_at is null
  ) then
    insert into public.role_assignments (company_id, profile_id, role, location_id, created_by)
    values (new.company_id, new.profile_id, 'shop_employee', v_target, app.actor_id());
  end if;
  return new;
end $$;
create trigger employees_sync_role after insert or update of profile_id, location_id, org_unit_id, active, exit_date
  on public.employees for each row execute function app.sync_shop_employee_role();

-- Rechte (Berechtigungsmatrix Block 2) ------------------------------------------------------
insert into app.role_permissions (role, action) values
  ('company_admin', 'employee.view'), ('company_admin', 'employee.manage'), ('company_admin', 'account.manage'),
  ('sales_manager', 'employee.view'), ('sales_manager', 'employee.manage'), ('sales_manager', 'account.manage'),
  ('regional_manager', 'employee.view'), ('regional_manager', 'employee.manage'), ('regional_manager', 'account.manage'),
  ('shop_manager', 'employee.view');

-- Pfad der Verankerung (Standort oder Pool-Einheit)
create function app.employee_path(p_location uuid, p_unit uuid) returns extensions.ltree
language sql stable security definer set search_path = '' as $$
  select coalesce((select u.path from public.org_units u where u.id = p_unit), app.location_path(p_location))
$$;

-- Sichtbar: im Ast mit employee.view, sich selbst, Support nur lesend
create function app.employee_visible(p_company uuid, p_profile uuid, p_location uuid, p_unit uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.has_support_access(p_company) or (
    p_company = app.current_company_id()
    and (p_profile = auth.uid() or app.can('employee.view', app.employee_path(p_location, p_unit)))
  )
$$;

create function app.profile_has_employee(p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.employees e where e.profile_id = p_profile)
$$;

-- Konten für die Rollenvergabe: nur noch über Zuweisungen im eigenen Ast. Konten mit
-- Mitarbeiter sind über den Mitarbeiter sichtbar (Policy unten).
create or replace function app.profile_visible_for_roles(p_profile uuid, p_company uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_company = app.current_company_id() and exists (
    select 1
    from public.role_assignments r
    left join public.org_units u on u.id = r.org_unit_id
    join app.my_assignments() me on true
    join app.role_permissions p on p.role = me.role and p.action = 'roles.assign'
    where r.profile_id = p_profile and app.assignment_active(r)
      and coalesce(u.path, app.location_path(r.location_id)) operator(extensions.<@) me.node_path
  )
$$;

-- Darf ich dieses Konto verwalten (Passwort, Einladung, Sperre)? Nie das eigene, nur im Ast
-- mit account.manage und nur bei Personen mit tieferen Rollen (Company Admin: alle).
create function app.can_manage_account(p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  with target as (
    select p.id, p.company_id,
           (select app.employee_path(e.location_id, e.org_unit_id) from public.employees e where e.profile_id = p.id) as emp_path
    from public.profiles p
    where p.id = p_profile and p.company_id = app.current_company_id() and p.id <> auth.uid()
  ),
  roles as (
    select r.role, coalesce(u.path, app.location_path(r.location_id)) as path
    from public.role_assignments r
    left join public.org_units u on u.id = r.org_unit_id
    where r.profile_id = p_profile and app.assignment_active(r)
  )
  select exists (select 1 from target)
    and (
      (select emp_path from target) is not null and app.can('account.manage', (select emp_path from target))
      or (select emp_path from target) is null and exists (select 1 from roles)
    )
    and not exists (
      select 1 from roles r
      where not (
        app.can('account.manage', r.path)
        and (app.my_rank_at(r.path) = 50 or app.role_rank(r.role) < app.my_rank_at(r.path))
      )
    )
$$;

-- Darf ich ein Konto anlegen? Für einen Mitarbeiter oder als „nur Konto“ mit Rolle (E67).
create function app.assert_account_create(p_employee uuid, p_role public.app_role, p_unit uuid, p_location uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid := app.current_company_id();
  v_emp public.employees;
  v_path extensions.ltree;
  v_rank integer;
begin
  if p_employee is not null then
    select * into v_emp from public.employees where id = p_employee;
    perform app.require(v_emp.company_id = v_company
      and app.can('account.manage', app.employee_path(v_emp.location_id, v_emp.org_unit_id)));
    if v_emp.profile_id is not null then
      raise exception 'Mitarbeiter hat bereits ein Konto' using errcode = 'P0001', hint = 'has_account';
    end if;
    if not v_emp.active or (v_emp.exit_date is not null and v_emp.exit_date < app.today()) then
      raise exception 'Mitarbeiter ist nicht aktiv' using errcode = 'P0001', hint = 'employee_inactive';
    end if;
    return;
  end if;

  if p_role is null then
    raise exception 'Konto ohne Mitarbeiter braucht eine Rolle' using errcode = '22023', hint = 'role_required';
  end if;
  if p_role = 'shop_employee' then
    raise exception 'Shop-Mitarbeiter ergibt sich aus der Verankerung' using errcode = 'P0001', hint = 'auto_role';
  end if;
  v_path := coalesce((select u.path from public.org_units u where u.id = p_unit and u.company_id = v_company),
                     (select app.location_path(l.id) from public.locations l where l.id = p_location and l.company_id = v_company));
  perform app.require(v_path is not null and app.can('roles.assign', v_path) and app.can('account.manage', v_path));
  v_rank := app.my_rank_at(v_path);
  if not (v_rank = 50 or app.role_rank(p_role) < v_rank) then
    raise exception 'Diese Rolle darfst du nicht vergeben' using errcode = '42501', hint = 'rank';
  end if;
end $$;

revoke all on function app.today(), app.employee_blocks_login(uuid), app.assert_keeps_company_admin(uuid, uuid),
  app.employee_path(uuid, uuid), app.employee_visible(uuid, uuid, uuid, uuid), app.profile_has_employee(uuid),
  app.can_manage_account(uuid), app.assert_account_create(uuid, public.app_role, uuid, uuid) from public;
grant execute on function app.today(), app.employee_blocks_login(uuid), app.employee_path(uuid, uuid),
  app.employee_visible(uuid, uuid, uuid, uuid), app.profile_has_employee(uuid), app.can_manage_account(uuid)
  to authenticated, service_role;

-- RLS ---------------------------------------------------------------------------------------
alter table public.employees enable row level security;
alter table public.employment_terms enable row level security;
revoke all on public.employees, public.employment_terms from anon, authenticated;
grant select on public.employees, public.employment_terms to authenticated;
grant all on public.employees, public.employment_terms to service_role;

create policy employees_select on public.employees for select to authenticated
  using (app.employee_visible(company_id, profile_id, location_id, org_unit_id));

-- Anstellungen: wie der Mitarbeiter (RLS der Mitarbeiter greift in der Unterabfrage)
create policy employment_terms_select on public.employment_terms for select to authenticated
  using (exists (select 1 from public.employees e where e.id = employee_id));

-- Eigene Verankerung (Standort oder Pool) sieht jeder, z. B. im Profil
create policy locations_select_own_anchor on public.locations for select to authenticated
  using (exists (select 1 from public.employees e where e.profile_id = (select auth.uid()) and e.location_id = locations.id));
create policy org_units_select_own_pool on public.org_units for select to authenticated
  using (exists (select 1 from public.employees e where e.profile_id = (select auth.uid()) and e.org_unit_id = org_units.id));

-- Konten von sichtbaren Mitarbeitern (z. B. Kontostatus in der Personenliste)
create policy profiles_select_employee on public.profiles for select to authenticated
  using (exists (select 1 from public.employees e where e.profile_id = profiles.id));

-- Mitarbeiter: Änderungen nur über geprüfte Funktionen ------------------------------------------

-- Verankerung prüfen: genau ein Knoten im eigenen Unternehmen; liefert den Pfad
create function app.anchor_path(p_company uuid, p_location uuid, p_unit uuid) returns extensions.ltree
language plpgsql stable security definer set search_path = '' as $$
begin
  if (p_location is null) = (p_unit is null) then
    raise exception 'Genau eine Verankerung nötig' using errcode = '22023', hint = 'anchor_required';
  end if;
  if p_location is not null then
    return (select app.location_path(l.id) from public.locations l where l.id = p_location and l.company_id = p_company);
  end if;
  return (select u.path from public.org_units u where u.id = p_unit and u.company_id = p_company);
end $$;

create function app.anchor_active(p_location uuid, p_unit uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select l.active from public.locations l where l.id = p_location),
                  (select u.active from public.org_units u where u.id = p_unit), false)
$$;
revoke all on function app.anchor_path(uuid, uuid, uuid), app.anchor_active(uuid, uuid) from public;

create function public.create_employee(
  p_first_name text, p_last_name text, p_personnel_number text, p_email text, p_phone text,
  p_entry_date date, p_exit_date date, p_location uuid, p_unit uuid,
  p_kind public.employment_kind, p_pensum numeric, p_min_hours numeric, p_max_hours numeric
) returns public.employees
language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid := app.current_company_id();
  v_path extensions.ltree;
  v_emp public.employees;
begin
  v_path := app.anchor_path(v_company, p_location, p_unit);
  perform app.require(v_company is not null and v_path is not null and app.can('employee.manage', v_path));
  if not app.anchor_active(p_location, p_unit) then
    raise exception 'Verankerung ist inaktiv' using errcode = 'P0001', hint = 'node_inactive';
  end if;
  insert into public.employees (company_id, first_name, last_name, personnel_number, email, phone,
                                entry_date, exit_date, location_id, org_unit_id)
  values (v_company, trim(p_first_name), trim(p_last_name), nullif(trim(p_personnel_number), ''),
          nullif(lower(trim(p_email)), ''), nullif(trim(p_phone), ''), p_entry_date, p_exit_date, p_location, p_unit)
  returning * into v_emp;
  insert into public.employment_terms (company_id, employee_id, valid_from, kind, pensum_pct, min_hours_month, max_hours_month)
  values (v_company, v_emp.id, p_entry_date, p_kind, p_pensum, p_min_hours, p_max_hours);
  return v_emp;
exception when unique_violation then
  raise exception 'Personalnummer bereits vergeben' using errcode = 'P0001', hint = 'number_taken';
end $$;

create function public.update_employee(
  p_employee uuid, p_first_name text, p_last_name text, p_personnel_number text, p_email text, p_phone text,
  p_entry_date date, p_exit_date date, p_location uuid, p_unit uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid := app.current_company_id();
  v_emp public.employees;
  v_new_path extensions.ltree;
  v_second date;
begin
  select * into v_emp from public.employees where id = p_employee;
  perform app.require(v_emp.company_id = v_company
    and app.can('employee.manage', app.employee_path(v_emp.location_id, v_emp.org_unit_id)));
  -- Neu verankern nur mit Recht am neuen Knoten (E70)
  v_new_path := app.anchor_path(v_company, p_location, p_unit);
  perform app.require(v_new_path is not null and app.can('employee.manage', v_new_path));
  if (p_location is distinct from v_emp.location_id or p_unit is distinct from v_emp.org_unit_id)
     and not app.anchor_active(p_location, p_unit) then
    raise exception 'Verankerung ist inaktiv' using errcode = 'P0001', hint = 'node_inactive';
  end if;
  select t.valid_from into v_second from public.employment_terms t
    where t.employee_id = p_employee order by t.valid_from offset 1 limit 1;
  if v_second is not null and p_entry_date >= v_second then
    raise exception 'Eintritt liegt nach einer späteren Anstellung' using errcode = 'P0001', hint = 'entry_after_term';
  end if;
  if v_emp.active and p_exit_date is not null and p_exit_date < app.today() then
    perform app.assert_keeps_company_admin(v_company, v_emp.profile_id);
  end if;

  update public.employees
    set first_name = trim(p_first_name), last_name = trim(p_last_name),
        personnel_number = nullif(trim(p_personnel_number), ''),
        email = nullif(lower(trim(p_email)), ''), phone = nullif(trim(p_phone), ''),
        entry_date = p_entry_date, exit_date = p_exit_date,
        location_id = p_location, org_unit_id = p_unit
    where id = p_employee;
  -- Erste Anstellung folgt dem Eintritt
  if p_entry_date <> v_emp.entry_date then
    perform set_config('app.term_sync', 'on', true);
    update public.employment_terms set valid_from = p_entry_date
      where id = (select t.id from public.employment_terms t where t.employee_id = p_employee order by t.valid_from limit 1);
    perform set_config('app.term_sync', '', true);
  end if;
  -- Kontoname folgt dem Mitarbeiter
  if v_emp.profile_id is not null then
    update public.profiles set full_name = trim(p_first_name) || ' ' || trim(p_last_name) where id = v_emp.profile_id;
  end if;
exception when unique_violation then
  raise exception 'Personalnummer bereits vergeben' using errcode = 'P0001', hint = 'number_taken';
end $$;

create function public.set_employee_active(p_employee uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_emp public.employees;
begin
  select * into v_emp from public.employees where id = p_employee;
  perform app.require(v_emp.company_id = app.current_company_id()
    and app.can('employee.manage', app.employee_path(v_emp.location_id, v_emp.org_unit_id)));
  if not p_active then
    perform app.assert_keeps_company_admin(v_emp.company_id, v_emp.profile_id);
  elsif not app.anchor_active(v_emp.location_id, v_emp.org_unit_id) then
    raise exception 'Verankerung ist inaktiv' using errcode = 'P0001', hint = 'node_inactive';
  end if;
  update public.employees set active = p_active where id = p_employee;
end $$;

-- Anstellung: neuer Eintrag ab Datum (E68)
create function public.add_employment_term(
  p_employee uuid, p_valid_from date, p_kind public.employment_kind, p_pensum numeric, p_min_hours numeric, p_max_hours numeric
) returns public.employment_terms
language plpgsql security definer set search_path = '' as $$
declare
  v_emp public.employees;
  v_term public.employment_terms;
begin
  select * into v_emp from public.employees where id = p_employee;
  perform app.require(v_emp.company_id = app.current_company_id()
    and app.can('employee.manage', app.employee_path(v_emp.location_id, v_emp.org_unit_id)));
  insert into public.employment_terms (company_id, employee_id, valid_from, kind, pensum_pct, min_hours_month, max_hours_month)
  values (v_emp.company_id, p_employee, p_valid_from, p_kind, p_pensum, p_min_hours, p_max_hours)
  returning * into v_term;
  return v_term;
exception when unique_violation then
  raise exception 'Neue Anstellungen gelten nach der letzten' using errcode = 'P0001', hint = 'term_not_latest';
end $$;

-- Jüngsten Eintrag korrigieren; der erste behält das Eintrittsdatum
create function public.update_employment_term(
  p_term uuid, p_valid_from date, p_kind public.employment_kind, p_pensum numeric, p_min_hours numeric, p_max_hours numeric
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_term public.employment_terms;
  v_emp public.employees;
  v_is_first boolean;
begin
  select * into v_term from public.employment_terms where id = p_term;
  select * into v_emp from public.employees where id = v_term.employee_id;
  perform app.require(v_emp.company_id = app.current_company_id()
    and app.can('employee.manage', app.employee_path(v_emp.location_id, v_emp.org_unit_id)));
  v_is_first := not exists (
    select 1 from public.employment_terms t where t.employee_id = v_term.employee_id and t.valid_from < v_term.valid_from
  );
  update public.employment_terms
    set valid_from = case when v_is_first then v_emp.entry_date else p_valid_from end,
        kind = p_kind, pensum_pct = p_pensum, min_hours_month = p_min_hours, max_hours_month = p_max_hours
    where id = p_term;
exception when unique_violation then
  raise exception 'Neue Anstellungen gelten nach der letzten' using errcode = 'P0001', hint = 'term_not_latest';
end $$;

create function public.delete_employment_term(p_term uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_emp public.employees;
begin
  select e.* into v_emp from public.employees e join public.employment_terms t on t.employee_id = e.id where t.id = p_term;
  perform app.require(v_emp.company_id = app.current_company_id()
    and app.can('employee.manage', app.employee_path(v_emp.location_id, v_emp.org_unit_id)));
  delete from public.employment_terms where id = p_term;
end $$;

-- Sollarbeitszeit (nur Company Admin)
create function public.set_weekly_hours(p_hours numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require(app.current_company_id() is not null and app.is_company_admin());
  update public.companies set weekly_hours = p_hours where id = app.current_company_id();
end $$;

-- Prüfungen vor Abläufen mit der Admin-API (der Server ruft sie mit dem Token des Benutzers auf)
create function public.check_account_create(p_employee uuid, p_role public.app_role, p_unit uuid, p_location uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.assert_account_create(p_employee, p_role, p_unit, p_location);
end $$;

create function public.check_account_manage(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require(app.can_manage_account(p_profile));
end $$;

-- Rollen: Shop-Mitarbeiter nur noch automatisch (E66) ------------------------------------------
create or replace function public.assign_role(p_profile uuid, p_role public.app_role, p_unit uuid default null, p_location uuid default null)
returns public.role_assignments
language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid := app.current_company_id();
  v_path extensions.ltree;
  v_rank integer;
  v_row public.role_assignments;
begin
  if p_role = 'shop_employee' then
    raise exception 'Shop-Mitarbeiter ergibt sich aus der Verankerung' using errcode = 'P0001', hint = 'auto_role';
  end if;
  if (p_unit is null) = (p_location is null) then
    raise exception 'Genau ein Knoten nötig' using errcode = '22023';
  end if;
  v_path := coalesce((select u.path from public.org_units u where u.id = p_unit and u.company_id = v_company),
                     (select app.location_path(l.id) from public.locations l where l.id = p_location and l.company_id = v_company));
  perform app.require(v_path is not null and app.can('roles.assign', v_path));
  v_rank := app.my_rank_at(v_path);
  if not (v_rank = 50 or app.role_rank(p_role) < v_rank) then
    raise exception 'Diese Rolle darfst du nicht vergeben' using errcode = '42501', hint = 'rank';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_profile and p.company_id = v_company and p.status = 'active') then
    raise exception 'Konto nicht gefunden' using errcode = 'P0002';
  end if;
  insert into public.role_assignments (company_id, profile_id, role, org_unit_id, location_id, created_by)
  values (v_company, p_profile, p_role, p_unit, p_location, auth.uid())
  returning * into v_row;
  return v_row;
exception when unique_violation then
  raise exception 'Diese Zuweisung besteht bereits' using errcode = 'P0001', hint = 'exists';
end $$;

create or replace function public.revoke_role(p_assignment uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.role_assignments;
  v_path extensions.ltree;
  v_rank integer;
begin
  select * into v_row from public.role_assignments where id = p_assignment and deleted_at is null;
  if v_row.id is null or v_row.company_id is distinct from app.current_company_id() then
    raise exception 'Zuweisung nicht gefunden' using errcode = 'P0002';
  end if;
  if v_row.role = 'shop_employee' then
    raise exception 'Shop-Mitarbeiter ergibt sich aus der Verankerung' using errcode = 'P0001', hint = 'auto_role';
  end if;
  v_path := coalesce((select u.path from public.org_units u where u.id = v_row.org_unit_id), app.location_path(v_row.location_id));
  perform app.require(app.can('roles.assign', v_path));
  v_rank := app.my_rank_at(v_path);
  if not (v_rank = 50 or app.role_rank(v_row.role) < v_rank) then
    raise exception 'Diese Rolle darfst du nicht entziehen' using errcode = '42501', hint = 'rank';
  end if;
  update public.role_assignments set deleted_at = now() where id = p_assignment;
end $$;

-- Personenliste: Mitarbeiter und Konten ohne Mitarbeiter (E67), mit den Rechten des Aufrufers
create function public.people_overview(p_company uuid)
returns table (
  employee_id uuid, profile_id uuid, first_name text, last_name text, display_name text, personnel_number text,
  location_id uuid, org_unit_id uuid, anchor_path text, entry_date date, exit_date date, employee_active boolean,
  term_kind public.employment_kind, pensum_pct numeric, account_status text, email text
)
language sql stable security invoker set search_path = '' as $$
  select e.id, e.profile_id, e.first_name, e.last_name, e.first_name || ' ' || e.last_name, e.personnel_number,
         e.location_id, e.org_unit_id, app.employee_path(e.location_id, e.org_unit_id)::text,
         e.entry_date, e.exit_date,
         e.active and (e.exit_date is null or e.exit_date >= app.today()),
         t.kind, t.pensum_pct,
         case
           when e.profile_id is null then 'none'
           when p.id is null then 'unknown'
           when p.status <> 'active' or not e.active or (e.exit_date is not null and e.exit_date < app.today()) then 'locked'
           when p.must_change_password and p.invited_at is not null then 'invited'
           when p.must_change_password then 'temp'
           else 'active'
         end,
         coalesce(p.email, e.email)
  from public.employees e
  left join public.profiles p on p.id = e.profile_id
  left join lateral (
    select x.kind, x.pensum_pct from public.employment_terms x
    where x.employee_id = e.id
    order by (x.valid_from <= app.today()) desc, case when x.valid_from <= app.today() then x.valid_from end desc nulls last, x.valid_from
    limit 1
  ) t on true
  where e.company_id = p_company
  union all
  select null, p.id, null, null, p.full_name,
         null, null, null, null, null, null, p.status = 'active',
         null, null,
         case
           when p.status <> 'active' then 'locked'
           when p.must_change_password and p.invited_at is not null then 'invited'
           when p.must_change_password then 'temp'
           else 'active'
         end,
         p.email
  from public.profiles p
  where p.company_id = p_company and not app.profile_has_employee(p.id)
$$;

revoke all on function public.create_employee(text, text, text, text, text, date, date, uuid, uuid, public.employment_kind, numeric, numeric, numeric),
  public.update_employee(uuid, text, text, text, text, text, date, date, uuid, uuid),
  public.set_employee_active(uuid, boolean),
  public.add_employment_term(uuid, date, public.employment_kind, numeric, numeric, numeric),
  public.update_employment_term(uuid, date, public.employment_kind, numeric, numeric, numeric),
  public.delete_employment_term(uuid), public.set_weekly_hours(numeric),
  public.check_account_create(uuid, public.app_role, uuid, uuid), public.check_account_manage(uuid),
  public.people_overview(uuid) from public, anon;
grant execute on function public.create_employee(text, text, text, text, text, date, date, uuid, uuid, public.employment_kind, numeric, numeric, numeric),
  public.update_employee(uuid, text, text, text, text, text, date, date, uuid, uuid),
  public.set_employee_active(uuid, boolean),
  public.add_employment_term(uuid, date, public.employment_kind, numeric, numeric, numeric),
  public.update_employment_term(uuid, date, public.employment_kind, numeric, numeric, numeric),
  public.delete_employment_term(uuid), public.set_weekly_hours(numeric),
  public.check_account_create(uuid, public.app_role, uuid, uuid), public.check_account_manage(uuid),
  public.people_overview(uuid) to authenticated;

-- Konten: serverseitig mit Service-Key, im Namen des Benutzers geprüft ----------------------------

-- Profil zum neuen Auth-Konto anlegen und verknüpfen (Mitarbeiter) bzw. Rolle vergeben (nur Konto)
create function public.svc_create_account(
  p_actor uuid, p_user uuid, p_email text, p_full_name text, p_invite boolean,
  p_employee uuid, p_role public.app_role, p_unit uuid, p_location uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid;
  v_name text := trim(p_full_name);
begin
  perform app.act_as(p_actor);
  v_company := app.current_company_id();
  perform app.assert_account_create(p_employee, p_role, p_unit, p_location);
  if p_employee is not null then
    select e.first_name || ' ' || e.last_name into v_name from public.employees e where e.id = p_employee;
  end if;
  insert into public.profiles (id, company_id, full_name, email, must_change_password, temp_password_expires_at, invited_at)
  values (p_user, v_company, v_name, lower(trim(p_email)), true,
          case when p_invite then null else now() + interval '7 days' end,
          case when p_invite then now() end);
  if p_employee is not null then
    update public.employees set profile_id = p_user where id = p_employee;
  else
    insert into public.role_assignments (company_id, profile_id, role, org_unit_id, location_id, created_by)
    values (v_company, p_user, p_role, p_unit, p_location, p_actor);
  end if;
end $$;

-- Neues temporäres Passwort durch eine Führungskraft (E23)
create function public.svc_issue_temp_password(p_actor uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.act_as(p_actor);
  perform app.require(app.can_manage_account(p_profile));
  update public.profiles
    set must_change_password = true, temp_password_expires_at = now() + interval '7 days', invited_at = null
    where id = p_profile;
end $$;

-- Einladung erneut gesendet
create function public.svc_mark_invited(p_actor uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.act_as(p_actor);
  perform app.require(app.can_manage_account(p_profile));
  update public.profiles
    set must_change_password = true, temp_password_expires_at = null, invited_at = now()
    where id = p_profile;
end $$;

-- Konto sperren oder entsperren (letzter Company Admin bleibt geschützt, Trigger aus Etappe 1)
create function public.svc_set_account_active(p_actor uuid, p_profile uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.act_as(p_actor);
  perform app.require(app.can_manage_account(p_profile));
  update public.profiles set status = case when p_active then 'active' else 'deactivated' end::public.account_status
    where id = p_profile;
end $$;

-- Eigenes Passwort gesetzt: auch eine offene Einladung ist erledigt
create or replace function public.svc_clear_temp_password(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('app.actor_id', p_profile::text, true);
  update public.profiles
    set must_change_password = false, temp_password_expires_at = null, invited_at = null
    where id = p_profile and (must_change_password or temp_password_expires_at is not null or invited_at is not null);
end $$;

revoke all on function public.svc_create_account(uuid, uuid, text, text, boolean, uuid, public.app_role, uuid, uuid),
  public.svc_issue_temp_password(uuid, uuid), public.svc_mark_invited(uuid, uuid),
  public.svc_set_account_active(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.svc_create_account(uuid, uuid, text, text, boolean, uuid, public.app_role, uuid, uuid),
  public.svc_issue_temp_password(uuid, uuid), public.svc_mark_invited(uuid, uuid),
  public.svc_set_account_active(uuid, uuid, boolean) to service_role;
