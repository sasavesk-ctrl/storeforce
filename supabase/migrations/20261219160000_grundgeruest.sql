-- storeforce – Etappe 0: Grundgerüst
-- Mandanten (companies), Benutzerprofile (profiles), Audit-Log.
-- Grundsatz: RLS auf jeder Tabelle, Standard "kein Zugriff" (Block 7).
-- Schreibzugriffe laufen in Etappe 0 ausschliesslich serverseitig (Service-Rolle).

create extension if not exists ltree with schema extensions;      -- Organisationsbaum (Etappe 2)
create extension if not exists btree_gist with schema extensions; -- Doppelbuchungssperre (Etappe 5)

-- Privates Schema für Hilfsfunktionen; nicht über die API erreichbar.
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;

-- Aufzählungen ----------------------------------------------------------------
create type public.company_status as enum ('active', 'suspended');
create type public.account_status as enum ('active', 'deactivated');

-- updated_at automatisch setzen ----------------------------------------------
create function app.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Mandanten -------------------------------------------------------------------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  status public.company_status not null default 'active',
  logo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.companies is 'Mandanten (Kundenunternehmen). Verwaltung ab Etappe 1.';

create trigger companies_updated_at before update on public.companies
  for each row execute function app.set_updated_at();

-- Benutzerprofile (1:1 zu auth.users) ----------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  company_id uuid references public.companies (id) on delete restrict,
  is_platform_admin boolean not null default false,
  full_name text not null check (length(trim(full_name)) between 1 and 200),
  email text not null,
  locale text not null default 'de' check (locale in ('de', 'fr', 'it')),
  status public.account_status not null default 'active',
  -- Temporäres Passwort (E18): Mechanik ab Etappe 3
  must_change_password boolean not null default false,
  temp_password_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Platform Admins gehören zu keinem Mandanten, alle anderen zu genau einem (E22).
  constraint profiles_company_or_platform check (is_platform_admin = (company_id is null))
);
comment on table public.profiles is 'Benutzerkonten. Benutzer werden nie gelöscht, nur deaktiviert.';
create index profiles_company_idx on public.profiles (company_id);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function app.set_updated_at();

-- Audit-Log -------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,                -- auth.uid() oder vom Server übergeben; null = System
  company_id uuid,              -- betroffener Mandant (null = Plattform)
  action text not null,         -- z. B. 'companies.update', 'auth.password_reset_requested'
  target_table text,
  target_id text,
  old_data jsonb,
  new_data jsonb,
  meta jsonb
);
comment on table public.audit_log is 'Unveränderliches Protokoll: wer hat wann was geändert.';
create index audit_log_company_idx on public.audit_log (company_id, occurred_at desc);
create index audit_log_target_idx on public.audit_log (target_table, target_id);

-- Einträge sind unveränderlich, auch für die Service-Rolle.
create function app.audit_log_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'audit_log ist unveränderlich';
end $$;
create trigger audit_log_no_update before update or delete on public.audit_log
  for each row execute function app.audit_log_immutable();

-- Allgemeiner Trigger: protokolliert jede Änderung einer Tabelle.
-- Mandant aus der Spalte company_id; für die Tabelle companies aus id.
create function app.audit_row() returns trigger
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
    auth.uid(),
    v_company,
    tg_table_name || '.' || lower(tg_op),
    tg_table_name,
    rec ->> 'id',
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create trigger companies_audit after insert or update or delete on public.companies
  for each row execute function app.audit_row();
create trigger profiles_audit after insert or update or delete on public.profiles
  for each row execute function app.audit_row();

-- Hilfsfunktionen für RLS ------------------------------------------------------
-- security definer: lesen das eigene Profil, ohne selbst an RLS zu scheitern.
create function app.current_company_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.company_id
  from public.profiles p
  join public.companies c on c.id = p.company_id
  where p.id = auth.uid() and p.status = 'active' and c.status = 'active'
$$;

create function app.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select p.is_platform_admin from public.profiles p where p.id = auth.uid() and p.status = 'active'),
    false
  )
$$;

revoke all on function app.current_company_id(), app.is_platform_admin() from public;
grant execute on function app.current_company_id(), app.is_platform_admin() to authenticated;

-- Row Level Security -----------------------------------------------------------
alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.audit_log enable row level security;

-- Anonyme Besucher: gar nichts.
revoke all on public.companies, public.profiles, public.audit_log from anon;
-- Angemeldete Benutzer: in Etappe 0 nur lesen; Schreiben nur serverseitig.
revoke insert, update, delete, truncate on public.companies, public.profiles, public.audit_log from authenticated;
revoke all on public.audit_log from authenticated;

-- Eigener Mandant (nur wenn aktiv) bzw. als Platform Admin alle Mandanten
-- (Verwaltungsdaten, E6).
create policy companies_select on public.companies
  for select to authenticated
  using (id = (select app.current_company_id()) or (select app.is_platform_admin()));

-- Jeder sieht sein eigenes Profil. Weitere Sichtbarkeit folgt mit den Rollen (Etappe 2).
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

-- audit_log: keine Policy = kein Zugriff über die API (Ansicht folgt in Etappe 1).

-- Lesen ausdrücklich erlauben (RLS entscheidet über die Zeilen).
grant select on public.companies, public.profiles to authenticated;
grant all on public.companies, public.profiles, public.audit_log to service_role;
