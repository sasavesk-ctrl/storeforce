-- storeforce – Etappe 1: Mandanten & Plattform
-- Rollen-Tabelle (E57), Support-Freigaben (E6, E55, E56), Logo-Speicher (E48, E59),
-- Passwortwechsel-Zwang in RLS (E18).

-- Audit: Akteur auch bei serverseitigen Abläufen festhalten ------------------------
-- Server-Funktionen setzen app.actor_id, wenn sie mit dem Service-Key laufen.
create or replace function app.actor_id() returns uuid
language sql stable set search_path = '' as $$
  select coalesce(auth.uid(), nullif(current_setting('app.actor_id', true), '')::uuid)
$$;

create or replace function app.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
  v_company uuid;
begin
  v_company := case
    when tg_table_name = 'companies' then (rec ->> 'id')::uuid
    else nullif(rec ->> 'company_id', '')::uuid
  end;
  insert into public.audit_log (actor_id, company_id, action, target_table, target_id, old_data, new_data)
  values (
    app.actor_id(),
    v_company,
    tg_table_name || '.' || lower(tg_op),
    tg_table_name,
    rec ->> 'id',
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

-- Passwortwechsel-Zwang: bis zur Änderung keine Mandantendaten (E18) -----------------
create or replace function app.current_company_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.company_id
  from public.profiles p
  join public.companies c on c.id = p.company_id
  where p.id = auth.uid()
    and p.status = 'active'
    and c.status = 'active'
    and not p.must_change_password
$$;

-- Rollen (E57) --------------------------------------------------------------------
-- Etappe 2 ergänzt die übrigen Rollen und den Organisationsknoten.
create type public.app_role as enum ('company_admin');

create table public.role_assignments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  profile_id uuid not null references public.profiles (id) on delete restrict,
  role public.app_role not null,
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  deleted_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint role_assignments_validity check (valid_until is null or valid_until > valid_from)
);
comment on table public.role_assignments is 'Rollenzuweisungen. Ab Etappe 2 zusätzlich mit Organisationsknoten.';
create index role_assignments_profile_idx on public.role_assignments (profile_id) where deleted_at is null;
create index role_assignments_company_idx on public.role_assignments (company_id, role) where deleted_at is null;
create unique index role_assignments_unique_active
  on public.role_assignments (company_id, profile_id, role) where deleted_at is null;

create trigger role_assignments_updated_at before update on public.role_assignments
  for each row execute function app.set_updated_at();
create trigger role_assignments_audit after insert or update or delete on public.role_assignments
  for each row execute function app.audit_row();

-- Zuweisung gilt jetzt?
create function app.assignment_active(r public.role_assignments) returns boolean
language sql stable set search_path = '' as $$
  select r.deleted_at is null and r.valid_from <= now() and (r.valid_until is null or r.valid_until > now())
$$;

create function app.is_company_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.role_assignments r
    where r.profile_id = auth.uid()
      and r.company_id = app.current_company_id()
      and r.role = 'company_admin'
      and app.assignment_active(r)
  )
$$;

-- Anzahl aktiver Company Admins eines Mandanten, optional ohne eine bestimmte Person
create function app.active_company_admins(p_company uuid, p_without_profile uuid default null) returns integer
language sql stable security definer set search_path = '' as $$
  select count(distinct r.profile_id)::integer
  from public.role_assignments r
  join public.profiles p on p.id = r.profile_id
  where r.company_id = p_company
    and r.role = 'company_admin'
    and app.assignment_active(r)
    and p.status = 'active'
    and (p_without_profile is null or r.profile_id <> p_without_profile)
$$;

-- Regel 4 (Block 2): mindestens ein aktiver Company Admin pro Mandant.
create function app.keep_last_company_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'role_assignments' then
    if old.role = 'company_admin' and app.assignment_active(old)
       and (tg_op = 'DELETE' or not app.assignment_active(new))
       and app.active_company_admins(old.company_id, old.profile_id) = 0 then
      raise exception 'Der letzte aktive Company Admin kann nicht entfernt werden'
        using errcode = 'P0001', hint = 'last_company_admin';
    end if;
  elsif tg_table_name = 'profiles' then
    if old.status = 'active' and new.status <> 'active' and old.company_id is not null
       and exists (
         select 1 from public.role_assignments r
         where r.profile_id = old.id and r.role = 'company_admin' and app.assignment_active(r)
       )
       and app.active_company_admins(old.company_id, old.id) = 0 then
      raise exception 'Der letzte aktive Company Admin kann nicht deaktiviert werden'
        using errcode = 'P0001', hint = 'last_company_admin';
    end if;
  end if;
  return coalesce(new, old);
end $$;

create trigger role_assignments_keep_last_admin before update or delete on public.role_assignments
  for each row execute function app.keep_last_company_admin();
create trigger profiles_keep_last_admin before update of status on public.profiles
  for each row execute function app.keep_last_company_admin();

-- Support-Freigaben (E6, E55, E56) ---------------------------------------------------
create table public.support_grants (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  granted_by uuid not null references public.profiles (id),
  valid_from timestamptz not null default now(),
  valid_until timestamptz not null,
  reason text check (reason is null or length(reason) <= 200),
  revoked_at timestamptz,
  revoked_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint support_grants_validity check (valid_until > valid_from)
);
comment on table public.support_grants is 'Zeitlich begrenzte Freigaben des Company Admins für den Support (nur lesen).';
create index support_grants_company_idx on public.support_grants (company_id, valid_until desc);

create table public.support_sessions (
  id uuid primary key default gen_random_uuid(),
  grant_id uuid not null references public.support_grants (id) on delete restrict,
  company_id uuid not null references public.companies (id) on delete restrict,
  platform_admin_id uuid not null references public.profiles (id),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
comment on table public.support_sessions is 'Tatsächliche Support-Zugriffe des Platform Admins.';
create index support_sessions_admin_open_idx on public.support_sessions (platform_admin_id) where ended_at is null;
create index support_sessions_company_idx on public.support_sessions (company_id, started_at desc);

create trigger support_grants_audit after insert or update or delete on public.support_grants
  for each row execute function app.audit_row();
create trigger support_sessions_audit after insert or update or delete on public.support_sessions
  for each row execute function app.audit_row();

-- Aktive Freigabe eines Mandanten (höchstens eine)
create function app.active_grant_id(p_company uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select g.id from public.support_grants g
  where g.company_id = p_company
    and g.revoked_at is null
    and now() >= g.valid_from and now() < g.valid_until
  order by g.valid_until desc
  limit 1
$$;

-- Platform Admin mit aktiver Freigabe und laufender Sitzung für diesen Mandanten
create function app.has_support_access(p_company uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_platform_admin() and exists (
    select 1
    from public.support_sessions s
    join public.support_grants g on g.id = s.grant_id
    where s.platform_admin_id = auth.uid()
      and s.company_id = p_company
      and s.ended_at is null
      and g.revoked_at is null
      and now() >= g.valid_from and now() < g.valid_until
  )
$$;

-- Lesender Zugriff auf Mandantendaten: eigener Mandant oder Support-Zugriff
create function app.can_read_company(p_company uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_company = app.current_company_id() or app.has_support_access(p_company)
$$;

revoke all on function app.is_company_admin(), app.active_company_admins(uuid, uuid), app.active_grant_id(uuid),
  app.has_support_access(uuid), app.can_read_company(uuid), app.actor_id(), app.assignment_active(public.role_assignments)
  from public;
grant execute on function app.is_company_admin(), app.has_support_access(uuid), app.can_read_company(uuid),
  app.actor_id(), app.assignment_active(public.role_assignments), app.active_grant_id(uuid)
  to authenticated, service_role;
grant execute on function app.active_company_admins(uuid, uuid) to service_role;

-- Abläufe, die Benutzer selbst auslösen (Rechte in der Datenbank geprüft) -------------

-- Company Admin erteilt eine Freigabe: 1 h, 24 h oder 168 h (E56)
create function public.grant_support_access(p_hours integer, p_reason text default null)
returns public.support_grants
language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid := app.current_company_id();
  v_grant public.support_grants;
begin
  if v_company is null or not app.is_company_admin() then
    raise exception 'Keine Berechtigung' using errcode = '42501';
  end if;
  if p_hours not in (1, 24, 168) then
    raise exception 'Ungültige Dauer' using errcode = '22023', hint = 'invalid_duration';
  end if;
  if app.active_grant_id(v_company) is not null then
    raise exception 'Es besteht bereits eine aktive Freigabe' using errcode = 'P0001', hint = 'grant_active';
  end if;
  insert into public.support_grants (company_id, granted_by, valid_until, reason)
  values (v_company, auth.uid(), now() + make_interval(hours => p_hours), nullif(trim(p_reason), ''))
  returning * into v_grant;
  return v_grant;
end $$;

-- Company Admin widerruft die aktive Freigabe; laufende Sitzungen enden sofort
create function public.revoke_support_grant(p_grant uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid := app.current_company_id();
begin
  if v_company is null or not app.is_company_admin() then
    raise exception 'Keine Berechtigung' using errcode = '42501';
  end if;
  update public.support_grants
    set revoked_at = now(), revoked_by = auth.uid()
    where id = p_grant and company_id = v_company and revoked_at is null;
  if not found then
    raise exception 'Freigabe nicht gefunden' using errcode = 'P0002';
  end if;
  update public.support_sessions set ended_at = now()
    where grant_id = p_grant and ended_at is null;
end $$;

-- Platform Admin startet den Support-Zugriff (nur mit aktiver Freigabe)
create function public.start_support_session(p_company uuid) returns public.support_sessions
language plpgsql security definer set search_path = '' as $$
declare
  v_grant uuid;
  v_session public.support_sessions;
begin
  if not app.is_platform_admin() then
    raise exception 'Keine Berechtigung' using errcode = '42501';
  end if;
  v_grant := app.active_grant_id(p_company);
  if v_grant is null then
    raise exception 'Keine aktive Freigabe' using errcode = 'P0001', hint = 'no_grant';
  end if;
  -- höchstens eine laufende Sitzung pro Platform Admin
  update public.support_sessions set ended_at = now()
    where platform_admin_id = auth.uid() and ended_at is null;
  insert into public.support_sessions (grant_id, company_id, platform_admin_id)
  values (v_grant, p_company, auth.uid())
  returning * into v_session;
  return v_session;
end $$;

-- Platform Admin beendet seinen Support-Zugriff
create function public.end_support_session() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_platform_admin() then
    raise exception 'Keine Berechtigung' using errcode = '42501';
  end if;
  update public.support_sessions set ended_at = now()
    where platform_admin_id = auth.uid() and ended_at is null;
end $$;

revoke all on function public.grant_support_access(integer, text), public.revoke_support_grant(uuid),
  public.start_support_session(uuid), public.end_support_session() from public, anon;
grant execute on function public.grant_support_access(integer, text), public.revoke_support_grant(uuid),
  public.start_support_session(uuid), public.end_support_session() to authenticated;

-- Serverseitige Abläufe (nur mit Service-Key, Platform Admin vorher im Server geprüft) ---

-- Unternehmen mit erstem Company Admin anlegen (in einer Transaktion).
-- Das Auth-Konto legt der Server vorher über die Admin-API an.
create function public.svc_create_company(p_actor uuid, p_name text, p_admin_id uuid, p_admin_name text, p_admin_email text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid;
begin
  perform set_config('app.actor_id', p_actor::text, true);
  insert into public.companies (name) values (trim(p_name)) returning id into v_company;
  insert into public.profiles (id, company_id, full_name, email, must_change_password, temp_password_expires_at)
  values (p_admin_id, v_company, trim(p_admin_name), lower(trim(p_admin_email)), true, now() + interval '7 days');
  insert into public.role_assignments (company_id, profile_id, role, created_by)
  values (v_company, p_admin_id, 'company_admin', p_actor);
  return v_company;
end $$;

-- Neues temporäres Passwort wurde gesetzt: Änderungszwang und Ablauf (E18)
create function public.svc_mark_temp_password(p_actor uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('app.actor_id', p_actor::text, true);
  update public.profiles
    set must_change_password = true, temp_password_expires_at = now() + interval '7 days'
    where id = p_profile;
end $$;

-- Benutzer hat sein eigenes Passwort gesetzt
create function public.svc_clear_temp_password(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('app.actor_id', p_profile::text, true);
  update public.profiles
    set must_change_password = false, temp_password_expires_at = null
    where id = p_profile and (must_change_password or temp_password_expires_at is not null);
end $$;

revoke all on function public.svc_create_company(uuid, text, uuid, text, text), public.svc_mark_temp_password(uuid, uuid),
  public.svc_clear_temp_password(uuid) from public, anon, authenticated;
grant execute on function public.svc_create_company(uuid, text, uuid, text, text), public.svc_mark_temp_password(uuid, uuid),
  public.svc_clear_temp_password(uuid) to service_role;

-- Mandanten bearbeiten ---------------------------------------------------------------
-- Platform Admin: Name und Status. Company Admin: Name und Logo des eigenen Unternehmens.
create function app.companies_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Server (Service-Key) und System: keine Einschränkung
  if auth.uid() is null or coalesce(current_setting('role', true), 'none') <> 'authenticated' then
    return new;
  end if;
  if app.is_platform_admin() then
    if new.logo_path is distinct from old.logo_path then
      raise exception 'Das Logo ändert nur das Unternehmen selbst' using errcode = '42501';
    end if;
  elsif new.status is distinct from old.status then
    raise exception 'Den Status ändert nur der Platform Admin' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger companies_guard before update on public.companies
  for each row execute function app.companies_guard();

grant update (name, status, logo_path) on public.companies to authenticated;

create policy companies_update on public.companies
  for update to authenticated
  using ((id = (select app.current_company_id()) and (select app.is_company_admin())) or (select app.is_platform_admin()))
  with check ((id = (select app.current_company_id()) and (select app.is_company_admin())) or (select app.is_platform_admin()));

-- Sichtbarkeit ----------------------------------------------------------------------
-- Company Admin und Support sehen die Profile des Unternehmens.
create policy profiles_select_company on public.profiles
  for select to authenticated
  using (
    company_id is not null and (
      (company_id = (select app.current_company_id()) and (select app.is_company_admin()))
      or (select app.has_support_access(company_id))
    )
  );

alter table public.role_assignments enable row level security;
alter table public.support_grants enable row level security;
alter table public.support_sessions enable row level security;

revoke all on public.role_assignments, public.support_grants, public.support_sessions from anon, authenticated;
grant select on public.role_assignments, public.support_grants, public.support_sessions to authenticated;
grant all on public.role_assignments, public.support_grants, public.support_sessions to service_role;

-- Eigene Rollen sieht jeder; alle Rollen des Mandanten sehen Company Admin und Support.
create policy role_assignments_select on public.role_assignments
  for select to authenticated
  using (
    profile_id = (select auth.uid())
    or (company_id = (select app.current_company_id()) and (select app.is_company_admin()))
    or (select app.has_support_access(company_id))
  );

-- Freigaben: Company Admin des Mandanten; Platform Admin (Verwaltungsdaten, E6).
create policy support_grants_select on public.support_grants
  for select to authenticated
  using (
    (company_id = (select app.current_company_id()) and (select app.is_company_admin()))
    or (select app.is_platform_admin())
  );

create policy support_sessions_select on public.support_sessions
  for select to authenticated
  using (
    (company_id = (select app.current_company_id()) and (select app.is_company_admin()))
    or (select app.is_platform_admin())
  );

-- Logo-Speicher (E59): privat, pro Unternehmen ein Ordner <company_id>/ -------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('company-logos', 'company-logos', false, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create function app.logo_company(p_name text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return split_part(p_name, '/', 1)::uuid;
exception when others then
  return null;
end $$;
grant execute on function app.logo_company(text) to authenticated;

create policy company_logos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'company-logos' and app.can_read_company(app.logo_company(name)));

create policy company_logos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'company-logos'
    and app.logo_company(name) = app.current_company_id()
    and app.is_company_admin()
  );

create policy company_logos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'company-logos' and app.logo_company(name) = app.current_company_id() and app.is_company_admin())
  with check (bucket_id = 'company-logos' and app.logo_company(name) = app.current_company_id() and app.is_company_admin());

create policy company_logos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'company-logos' and app.logo_company(name) = app.current_company_id() and app.is_company_admin());
