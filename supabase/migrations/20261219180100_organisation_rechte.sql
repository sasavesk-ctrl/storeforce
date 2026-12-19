-- storeforce – Etappe 2 (Teil 2): Organisationsbaum, schlanke Standorte, Rolle × Knoten,
-- Rechte (E1, E2, E9–E15, E60–E65).

-- Ebenentypen -----------------------------------------------------------------------
create table public.level_types (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  name text not null check (length(trim(name)) between 1 and 60),
  sort integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index level_types_name_unique on public.level_types (company_id, lower(name));
create trigger level_types_updated_at before update on public.level_types
  for each row execute function app.set_updated_at();
create trigger level_types_audit after insert or update or delete on public.level_types
  for each row execute function app.audit_row();

-- Organisationseinheiten (Baum mit vorberechnetem Pfad) ---------------------------------
create table public.org_units (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  parent_id uuid references public.org_units (id) on delete restrict,
  level_type_id uuid references public.level_types (id) on delete restrict,
  name text not null check (length(trim(name)) between 1 and 120),
  path extensions.ltree not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.org_units is 'Organisationsbaum. Wurzel = Unternehmen (parent_id null, E65). Nie löschen, nur deaktivieren.';
create unique index org_units_one_root on public.org_units (company_id) where parent_id is null;
create index org_units_path_gist on public.org_units using gist (path);
create index org_units_parent_idx on public.org_units (parent_id);
create index org_units_company_idx on public.org_units (company_id);

-- Pfad-Bezeichner aus der ID (ltree erlaubt nur Buchstaben, Ziffern und _)
create function app.node_label(p_id uuid) returns extensions.ltree
language sql immutable set search_path = '' as $$
  select replace(p_id::text, '-', '_')::extensions.ltree
$$;

-- Pfad setzen, Kreise und Mandantenwechsel verhindern
create function app.org_units_path() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_parent public.org_units;
begin
  if new.parent_id is null then
    if tg_op = 'UPDATE' and old.parent_id is not null then
      raise exception 'Eine Einheit kann nicht zur Wurzel werden' using errcode = 'P0001';
    end if;
    new.path := app.node_label(new.id);
    return new;
  end if;
  if tg_op = 'UPDATE' and old.parent_id is null then
    raise exception 'Die Wurzel kann nicht verschoben werden' using errcode = 'P0001', hint = 'root';
  end if;
  select * into v_parent from public.org_units where id = new.parent_id;
  if v_parent.company_id is distinct from new.company_id then
    raise exception 'Übergeordnete Einheit gehört zu einem anderen Unternehmen' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and v_parent.path operator(extensions.<@) old.path then
    raise exception 'Eine Einheit kann nicht in ihren eigenen Ast verschoben werden' using errcode = 'P0001', hint = 'cycle';
  end if;
  new.path := v_parent.path operator(extensions.||) app.node_label(new.id);
  return new;
end $$;

create trigger org_units_path before insert or update of parent_id on public.org_units
  for each row execute function app.org_units_path();

-- Beim Verschieben die Pfade des ganzen Asts nachführen
create function app.org_units_move_subtree() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.path operator(extensions.<>) old.path then
    update public.org_units
      set path = new.path operator(extensions.||) extensions.subpath(path, extensions.nlevel(old.path))
      where path operator(extensions.<@) old.path and id <> new.id;
  end if;
  return new;
end $$;

create trigger org_units_move_subtree after update of parent_id on public.org_units
  for each row execute function app.org_units_move_subtree();
create trigger org_units_updated_at before update on public.org_units
  for each row execute function app.set_updated_at();
create trigger org_units_audit after insert or update or delete on public.org_units
  for each row execute function app.audit_row();

-- Wurzel-Einheit automatisch pro Unternehmen (E65), Name folgt dem Firmennamen
create function app.companies_root_unit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.org_units (id, company_id, name, path)
    values (gen_random_uuid(), new.id, new.name, 'x')  -- Pfad setzt der Trigger
    ;
  elsif new.name is distinct from old.name then
    update public.org_units set name = new.name where company_id = new.id and parent_id is null;
  end if;
  return new;
end $$;

create trigger companies_root_unit after insert or update of name on public.companies
  for each row execute function app.companies_root_unit();

-- Bestehende Unternehmen nachtragen
insert into public.org_units (company_id, name, path)
select c.id, c.name, 'x' from public.companies c
where not exists (select 1 from public.org_units u where u.company_id = c.id and u.parent_id is null);

-- Schlanke Standorte (E60) -----------------------------------------------------------
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  org_unit_id uuid not null references public.org_units (id) on delete restrict,
  name text not null check (length(trim(name)) between 1 and 120),
  short_code text not null check (short_code ~ '^[A-Za-z0-9][A-Za-z0-9-]{0,15}$'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.locations is 'Verkaufsstandorte (Ausbau in Etappe 4). Nie löschen, nur deaktivieren.';
create unique index locations_code_unique on public.locations (company_id, upper(short_code));
create index locations_unit_idx on public.locations (org_unit_id);

create function app.locations_same_company() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.org_units u where u.id = new.org_unit_id and u.company_id = new.company_id) then
    raise exception 'Einheit gehört zu einem anderen Unternehmen' using errcode = 'P0001';
  end if;
  new.short_code := upper(new.short_code);
  return new;
end $$;
create trigger locations_same_company before insert or update of org_unit_id, company_id, short_code on public.locations
  for each row execute function app.locations_same_company();
create trigger locations_updated_at before update on public.locations
  for each row execute function app.set_updated_at();
create trigger locations_audit after insert or update or delete on public.locations
  for each row execute function app.audit_row();

-- Pfad eines Standorts: Pfad der Einheit + eigener Bezeichner
create function app.location_path(p_location uuid) returns extensions.ltree
language sql stable security definer set search_path = '' as $$
  select u.path operator(extensions.||) app.node_label(l.id)
  from public.locations l join public.org_units u on u.id = l.org_unit_id
  where l.id = p_location
$$;

-- Rollen × Knoten ------------------------------------------------------------------
alter table public.role_assignments
  add column org_unit_id uuid references public.org_units (id) on delete restrict,
  add column location_id uuid references public.locations (id) on delete restrict;

-- Bestehende Company Admins an die Wurzel hängen
update public.role_assignments r
  set org_unit_id = (select u.id from public.org_units u where u.company_id = r.company_id and u.parent_id is null)
  where r.org_unit_id is null and r.location_id is null;

alter table public.role_assignments
  add constraint role_assignments_one_node check ((org_unit_id is null) <> (location_id is null));

drop index public.role_assignments_unique_active;
create unique index role_assignments_unique_active
  on public.role_assignments (profile_id, role, coalesce(org_unit_id, location_id)) where deleted_at is null;
create index role_assignments_unit_idx on public.role_assignments (org_unit_id) where deleted_at is null;
create index role_assignments_location_idx on public.role_assignments (location_id) where deleted_at is null;

-- Rang einer Rolle: vergeben wird nur unterhalb der eigenen (Block 2, Regel 1)
create function app.role_rank(p_role public.app_role) returns integer
language sql immutable set search_path = '' as $$
  select case p_role
    when 'company_admin' then 50
    when 'sales_manager' then 40
    when 'regional_manager' then 30
    when 'shop_manager' then 20
    when 'shop_employee' then 10
  end
$$;

-- Rolle passt zur Knotenart (E64), Knoten und Konto im selben Unternehmen
create function app.validate_assignment() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_unit public.org_units;
  v_location public.locations;
begin
  if (new.org_unit_id is null) = (new.location_id is null) then
    raise exception 'Genau ein Knoten (Einheit oder Standort) nötig' using errcode = '23514';
  end if;
  if not exists (select 1 from public.profiles p where p.id = new.profile_id and p.company_id = new.company_id) then
    raise exception 'Konto gehört nicht zu diesem Unternehmen' using errcode = 'P0001';
  end if;
  if new.org_unit_id is not null then
    select * into v_unit from public.org_units where id = new.org_unit_id;
    if v_unit.company_id is distinct from new.company_id then
      raise exception 'Knoten gehört zu einem anderen Unternehmen' using errcode = 'P0001';
    end if;
  else
    select * into v_location from public.locations where id = new.location_id;
    if v_location.company_id is distinct from new.company_id then
      raise exception 'Knoten gehört zu einem anderen Unternehmen' using errcode = 'P0001';
    end if;
  end if;

  if (new.role = 'company_admin' and (v_unit.id is null or v_unit.parent_id is not null))
     or (new.role = 'sales_manager' and v_unit.id is null)
     or (new.role = 'regional_manager' and (v_unit.id is null or v_unit.parent_id is null))
     or (new.role in ('shop_manager', 'shop_employee') and v_location.id is null) then
    raise exception 'Diese Rolle passt nicht zu dieser Art von Knoten' using errcode = 'P0001', hint = 'wrong_node';
  end if;
  return new;
end $$;

create trigger role_assignments_validate before insert or update of role, org_unit_id, location_id, profile_id
  on public.role_assignments for each row execute function app.validate_assignment();

-- Rollenbezeichnungen (E9) -------------------------------------------------------------
create table public.role_labels (
  company_id uuid not null references public.companies (id) on delete restrict,
  role public.app_role not null,
  label text not null check (length(trim(label)) between 1 and 60),
  updated_at timestamptz not null default now(),
  primary key (company_id, role)
);
create trigger role_labels_updated_at before update on public.role_labels
  for each row execute function app.set_updated_at();
create trigger role_labels_audit after insert or update or delete on public.role_labels
  for each row execute function app.audit_row();

-- Gewählter Bereich (Bereichswähler) ---------------------------------------------------
alter table public.profiles
  add column scope_unit_id uuid references public.org_units (id) on delete set null,
  add column scope_location_id uuid references public.locations (id) on delete set null;

-- Rechte: Rolle → Aktionen (E9, erweiterbar) --------------------------------------------
create table app.role_permissions (
  role public.app_role not null,
  action text not null,
  primary key (role, action)
);
insert into app.role_permissions (role, action) values
  ('company_admin', 'org.view'), ('company_admin', 'org.manage'), ('company_admin', 'location.manage'),
  ('company_admin', 'roles.assign'), ('company_admin', 'settings.manage'),
  ('sales_manager', 'org.view'), ('sales_manager', 'org.manage'), ('sales_manager', 'location.manage'),
  ('sales_manager', 'roles.assign'),
  ('regional_manager', 'org.view'), ('regional_manager', 'roles.assign'),
  ('shop_manager', 'org.view');

-- Meine aktiven Zuweisungen im aktuellen Unternehmen, mit Pfad des Knotens
create function app.my_assignments()
returns table (role public.app_role, node_path extensions.ltree, org_unit_id uuid, location_id uuid)
language sql stable security definer set search_path = '' as $$
  select r.role,
         coalesce(u.path, app.location_path(r.location_id)),
         r.org_unit_id,
         r.location_id
  from public.role_assignments r
  left join public.org_units u on u.id = r.org_unit_id
  where r.profile_id = auth.uid()
    and r.company_id = app.current_company_id()
    and app.assignment_active(r)
$$;

-- Darf ich die Aktion am Knoten mit diesem Pfad ausführen? (gilt im ganzen Ast darunter)
create function app.can(p_action text, p_path extensions.ltree) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from app.my_assignments() a
    join app.role_permissions p on p.role = a.role and p.action = p_action
    where p_path operator(extensions.<@) a.node_path
  )
$$;

-- Höchster Rang meiner Rollen, die den Knoten abdecken
create function app.my_rank_at(p_path extensions.ltree) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(max(app.role_rank(a.role)), 0)
  from app.my_assignments() a
  where p_path operator(extensions.<@) a.node_path
$$;

-- Sichtbarkeit: eigener Ast (Leitungsrollen) und Pfad nach oben (alle ausser Shop-Mitarbeiter)
create function app.node_visible(p_company uuid, p_path extensions.ltree) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.has_support_access(p_company) or (
    p_company = app.current_company_id() and exists (
      select 1 from app.my_assignments() a
      where a.role <> 'shop_employee'
        and (p_path operator(extensions.<@) a.node_path or a.node_path operator(extensions.<@) p_path)
    )
  )
$$;

create function app.location_visible(p_company uuid, p_location uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.node_visible(p_company, app.location_path(p_location))
    or exists (select 1 from app.my_assignments() a where a.location_id = p_location)
$$;

-- Konten, die ich für die Rollenvergabe sehe: eigenes, solche mit Zuweisung in meinem Ast
-- und solche ohne Zuweisung (Etappe 3 verfeinert das über die Verankerung).
create function app.profile_visible_for_roles(p_profile uuid, p_company uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_company = app.current_company_id() and exists (
    select 1 from app.my_assignments() me
    join app.role_permissions p on p.role = me.role and p.action = 'roles.assign'
  ) and (
    not exists (
      select 1 from public.role_assignments r
      where r.profile_id = p_profile and r.deleted_at is null
    )
    or exists (
      select 1
      from public.role_assignments r
      left join public.org_units u on u.id = r.org_unit_id
      join app.my_assignments() me on true
      join app.role_permissions p on p.role = me.role and p.action = 'roles.assign'
      where r.profile_id = p_profile and app.assignment_active(r)
        and coalesce(u.path, app.location_path(r.location_id)) operator(extensions.<@) me.node_path
    )
  )
$$;

revoke all on function app.node_label(uuid), app.location_path(uuid), app.role_rank(public.app_role), app.my_assignments(),
  app.can(text, extensions.ltree), app.my_rank_at(extensions.ltree), app.node_visible(uuid, extensions.ltree),
  app.location_visible(uuid, uuid), app.profile_visible_for_roles(uuid, uuid) from public;
grant execute on function app.node_label(uuid), app.location_path(uuid), app.role_rank(public.app_role), app.my_assignments(),
  app.can(text, extensions.ltree), app.my_rank_at(extensions.ltree), app.node_visible(uuid, extensions.ltree),
  app.location_visible(uuid, uuid), app.profile_visible_for_roles(uuid, uuid) to authenticated, service_role;
grant select on app.role_permissions to authenticated, service_role;

-- RLS ---------------------------------------------------------------------------------
alter table public.level_types enable row level security;
alter table public.org_units enable row level security;
alter table public.locations enable row level security;
alter table public.role_labels enable row level security;

revoke all on public.level_types, public.org_units, public.locations, public.role_labels from anon, authenticated;
grant select on public.level_types, public.org_units, public.locations, public.role_labels to authenticated;
grant insert, update (name, sort, active) on public.level_types to authenticated;
grant insert, update, delete on public.role_labels to authenticated;  -- RLS: nur Company Admin, nur eigenes Unternehmen
grant all on public.level_types, public.org_units, public.locations, public.role_labels to service_role;

-- Ebenentypen und Rollenbezeichnungen: alle im Unternehmen lesen, nur Company Admin ändert
create policy level_types_select on public.level_types for select to authenticated
  using (app.can_read_company(company_id));
create policy level_types_insert on public.level_types for insert to authenticated
  with check (company_id = (select app.current_company_id()) and (select app.is_company_admin()));
create policy level_types_update on public.level_types for update to authenticated
  using (company_id = (select app.current_company_id()) and (select app.is_company_admin()))
  with check (company_id = (select app.current_company_id()) and (select app.is_company_admin()));

create policy role_labels_select on public.role_labels for select to authenticated
  using (app.can_read_company(company_id));
create policy role_labels_insert on public.role_labels for insert to authenticated
  with check (company_id = (select app.current_company_id()) and (select app.is_company_admin()));
create policy role_labels_update on public.role_labels for update to authenticated
  using (company_id = (select app.current_company_id()) and (select app.is_company_admin()))
  with check (company_id = (select app.current_company_id()) and (select app.is_company_admin()));
create policy role_labels_delete on public.role_labels for delete to authenticated
  using (company_id = (select app.current_company_id()) and (select app.is_company_admin()));

-- Einheiten und Standorte: lesen nach Sichtbarkeit, schreiben nur über Funktionen
create policy org_units_select on public.org_units for select to authenticated
  using (app.node_visible(company_id, path));
create policy locations_select on public.locations for select to authenticated
  using (app.location_visible(company_id, id));

-- Zuweisungen: zusätzlich alle im sichtbaren Ast
drop policy role_assignments_select on public.role_assignments;
create policy role_assignments_select on public.role_assignments for select to authenticated
  using (
    profile_id = (select auth.uid())
    or (company_id = (select app.current_company_id()) and (select app.is_company_admin()))
    or (select app.has_support_access(company_id))
    or (org_unit_id is not null and exists (select 1 from public.org_units u where u.id = org_unit_id and app.node_visible(u.company_id, u.path)))
    or (location_id is not null and app.location_visible(company_id, location_id))
  );

-- Profile: zusätzlich die für die Rollenvergabe sichtbaren
create policy profiles_select_for_roles on public.profiles for select to authenticated
  using (company_id is not null and app.profile_visible_for_roles(id, company_id));

-- Funktionen für Änderungen (Rechte in der Datenbank geprüft) -------------------------------

create function app.require(p_ok boolean) returns void
language plpgsql set search_path = '' as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'Keine Berechtigung' using errcode = '42501';
  end if;
end $$;

create function public.create_org_unit(p_parent uuid, p_name text, p_level_type uuid default null)
returns public.org_units
language plpgsql security definer set search_path = '' as $$
declare
  v_parent public.org_units;
  v_unit public.org_units;
begin
  select * into v_parent from public.org_units where id = p_parent;
  perform app.require(v_parent.company_id = app.current_company_id() and app.can('org.manage', v_parent.path));
  if not v_parent.active then
    raise exception 'Übergeordnete Einheit ist inaktiv' using errcode = 'P0001', hint = 'parent_inactive';
  end if;
  insert into public.org_units (company_id, parent_id, level_type_id, name, path)
  values (v_parent.company_id, p_parent, p_level_type, trim(p_name), 'x')
  returning * into v_unit;
  return v_unit;
end $$;

create function public.update_org_unit(p_unit uuid, p_name text, p_level_type uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_unit public.org_units;
begin
  select * into v_unit from public.org_units where id = p_unit;
  perform app.require(v_unit.company_id = app.current_company_id() and app.can('org.manage', v_unit.path));
  if v_unit.parent_id is null then
    raise exception 'Die Wurzel heisst wie das Unternehmen' using errcode = 'P0001', hint = 'root';
  end if;
  update public.org_units set name = trim(p_name), level_type_id = p_level_type where id = p_unit;
end $$;

create function public.move_org_unit(p_unit uuid, p_new_parent uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_unit public.org_units;
  v_target public.org_units;
begin
  select * into v_unit from public.org_units where id = p_unit;
  select * into v_target from public.org_units where id = p_new_parent;
  perform app.require(
    v_unit.company_id = app.current_company_id()
    and v_target.company_id = v_unit.company_id
    and app.can('org.manage', v_unit.path)
    and app.can('org.manage', v_target.path)
  );
  if not v_target.active then
    raise exception 'Ziel ist inaktiv' using errcode = 'P0001', hint = 'parent_inactive';
  end if;
  update public.org_units set parent_id = p_new_parent where id = p_unit;
end $$;

create function public.set_org_unit_active(p_unit uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_unit public.org_units;
begin
  select * into v_unit from public.org_units where id = p_unit;
  perform app.require(v_unit.company_id = app.current_company_id() and app.can('org.manage', v_unit.path));
  if v_unit.parent_id is null then
    raise exception 'Die Wurzel kann nicht deaktiviert werden' using errcode = 'P0001', hint = 'root';
  end if;
  if not p_active and (
    exists (select 1 from public.org_units c where c.parent_id = p_unit and c.active)
    or exists (select 1 from public.locations l where l.org_unit_id = p_unit and l.active)
  ) then
    raise exception 'Darunter hängen noch aktive Einheiten oder Standorte' using errcode = 'P0001', hint = 'has_active_children';
  end if;
  if p_active and not exists (select 1 from public.org_units p where p.id = v_unit.parent_id and p.active) then
    raise exception 'Übergeordnete Einheit ist inaktiv' using errcode = 'P0001', hint = 'parent_inactive';
  end if;
  update public.org_units set active = p_active where id = p_unit;
end $$;

create function public.create_location(p_unit uuid, p_name text, p_short_code text) returns public.locations
language plpgsql security definer set search_path = '' as $$
declare
  v_unit public.org_units;
  v_location public.locations;
begin
  select * into v_unit from public.org_units where id = p_unit;
  perform app.require(v_unit.company_id = app.current_company_id() and app.can('location.manage', v_unit.path));
  if not v_unit.active then
    raise exception 'Einheit ist inaktiv' using errcode = 'P0001', hint = 'parent_inactive';
  end if;
  insert into public.locations (company_id, org_unit_id, name, short_code)
  values (v_unit.company_id, p_unit, trim(p_name), trim(p_short_code))
  returning * into v_location;
  return v_location;
exception when unique_violation then
  raise exception 'Kürzel bereits vergeben' using errcode = 'P0001', hint = 'code_taken';
end $$;

create function public.update_location(p_location uuid, p_name text, p_short_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_location public.locations;
begin
  select * into v_location from public.locations where id = p_location;
  perform app.require(v_location.company_id = app.current_company_id() and app.can('location.manage', app.location_path(p_location)));
  update public.locations set name = trim(p_name), short_code = trim(p_short_code) where id = p_location;
exception when unique_violation then
  raise exception 'Kürzel bereits vergeben' using errcode = 'P0001', hint = 'code_taken';
end $$;

create function public.move_location(p_location uuid, p_new_unit uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_location public.locations;
  v_target public.org_units;
begin
  select * into v_location from public.locations where id = p_location;
  select * into v_target from public.org_units where id = p_new_unit;
  perform app.require(
    v_location.company_id = app.current_company_id()
    and v_target.company_id = v_location.company_id
    and app.can('location.manage', app.location_path(p_location))
    and app.can('location.manage', v_target.path)
  );
  if not v_target.active then
    raise exception 'Ziel ist inaktiv' using errcode = 'P0001', hint = 'parent_inactive';
  end if;
  update public.locations set org_unit_id = p_new_unit where id = p_location;
end $$;

create function public.set_location_active(p_location uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_location public.locations;
begin
  select * into v_location from public.locations where id = p_location;
  perform app.require(v_location.company_id = app.current_company_id() and app.can('location.manage', app.location_path(p_location)));
  if p_active and not exists (select 1 from public.org_units u where u.id = v_location.org_unit_id and u.active) then
    raise exception 'Einheit ist inaktiv' using errcode = 'P0001', hint = 'parent_inactive';
  end if;
  update public.locations set active = p_active where id = p_location;
end $$;

-- Rolle vergeben: im eigenen Ast und nur unterhalb der eigenen Rolle (Company Admin: alle)
create function public.assign_role(p_profile uuid, p_role public.app_role, p_unit uuid default null, p_location uuid default null)
returns public.role_assignments
language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid := app.current_company_id();
  v_path extensions.ltree;
  v_rank integer;
  v_row public.role_assignments;
begin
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

-- Rolle entziehen (Soft-Delete), gleiche Regeln
create function public.revoke_role(p_assignment uuid) returns void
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
  v_path := coalesce((select u.path from public.org_units u where u.id = v_row.org_unit_id), app.location_path(v_row.location_id));
  perform app.require(app.can('roles.assign', v_path));
  v_rank := app.my_rank_at(v_path);
  if not (v_rank = 50 or app.role_rank(v_row.role) < v_rank) then
    raise exception 'Diese Rolle darfst du nicht entziehen' using errcode = '42501', hint = 'rank';
  end if;
  update public.role_assignments set deleted_at = now() where id = p_assignment;
end $$;

-- Bereichswähler: nur einer meiner Knoten (oder leer = erster)
create function public.set_my_scope(p_unit uuid default null, p_location uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (p_unit is not null or p_location is not null) and not exists (
    select 1 from app.my_assignments() a
    where (p_unit is not null and a.org_unit_id = p_unit) or (p_location is not null and a.location_id = p_location)
  ) then
    raise exception 'Kein eigener Bereich' using errcode = '42501';
  end if;
  update public.profiles set scope_unit_id = p_unit, scope_location_id = p_location where id = auth.uid();
end $$;

revoke all on function public.create_org_unit(uuid, text, uuid), public.update_org_unit(uuid, text, uuid),
  public.move_org_unit(uuid, uuid), public.set_org_unit_active(uuid, boolean),
  public.create_location(uuid, text, text), public.update_location(uuid, text, text),
  public.move_location(uuid, uuid), public.set_location_active(uuid, boolean),
  public.assign_role(uuid, public.app_role, uuid, uuid), public.revoke_role(uuid),
  public.set_my_scope(uuid, uuid) from public, anon;
grant execute on function public.create_org_unit(uuid, text, uuid), public.update_org_unit(uuid, text, uuid),
  public.move_org_unit(uuid, uuid), public.set_org_unit_active(uuid, boolean),
  public.create_location(uuid, text, text), public.update_location(uuid, text, text),
  public.move_location(uuid, uuid), public.set_location_active(uuid, boolean),
  public.assign_role(uuid, public.app_role, uuid, uuid), public.revoke_role(uuid),
  public.set_my_scope(uuid, uuid) to authenticated;
revoke all on function app.require(boolean) from public;
grant execute on function app.require(boolean) to authenticated, service_role;

-- Unternehmen anlegen: erster Company Admin an der Wurzel (ersetzt Fassung aus Etappe 1)
create or replace function public.svc_create_company(p_actor uuid, p_name text, p_admin_id uuid, p_admin_name text, p_admin_email text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid;
begin
  perform set_config('app.actor_id', p_actor::text, true);
  insert into public.companies (name) values (trim(p_name)) returning id into v_company;
  insert into public.profiles (id, company_id, full_name, email, must_change_password, temp_password_expires_at)
  values (p_admin_id, v_company, trim(p_admin_name), lower(trim(p_admin_email)), true, now() + interval '7 days');
  insert into public.role_assignments (company_id, profile_id, role, org_unit_id, created_by)
  values (v_company, p_admin_id, 'company_admin',
          (select u.id from public.org_units u where u.company_id = v_company and u.parent_id is null), p_actor);
  return v_company;
end $$;

-- Meine Zuständigkeiten für die Oberfläche (Navigation, Bereichswähler, Schaltflächen).
-- Die Datenbank prüft jede Änderung trotzdem selbst.
create function public.my_role_nodes()
returns table (id uuid, role public.app_role, kind text, node_id uuid, node_name text, path text)
language sql stable security definer set search_path = '' as $$
  select r.id,
         r.role,
         case when r.location_id is not null then 'location' when u.parent_id is null then 'root' else 'unit' end,
         coalesce(r.org_unit_id, r.location_id),
         coalesce(u.name, l.name),
         coalesce(u.path, app.location_path(r.location_id))::text
  from public.role_assignments r
  left join public.org_units u on u.id = r.org_unit_id
  left join public.locations l on l.id = r.location_id
  where r.profile_id = auth.uid()
    and r.company_id = app.current_company_id()
    and app.assignment_active(r)
  order by app.role_rank(r.role) desc, coalesce(u.name, l.name)
$$;
revoke all on function public.my_role_nodes() from public, anon;
grant execute on function public.my_role_nodes() to authenticated;
