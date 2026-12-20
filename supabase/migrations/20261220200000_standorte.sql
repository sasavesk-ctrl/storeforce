-- storeforce – Etappe 4: Standorte
-- Stammdaten mit Kanton (E28), Öffnungszeiten ab Datum (E24, E74), Ausnahmen (E26),
-- Kantonsfeiertage automatisch wirksam (E25, E71), Regeln fest im System (E72),
-- berechnet statt kopiert (E75). Eine Funktion für die Planung: public.location_days.

create extension if not exists btree_gist with schema extensions;

-- Kantone ---------------------------------------------------------------------------
create function app.is_canton(p_code text) returns boolean
language sql immutable set search_path = '' as $$
  select p_code = any (array['AG','AI','AR','BE','BL','BS','FR','GE','GL','GR','JU','LU','NE','NW','OW',
                             'SG','SH','SO','SZ','TG','TI','UR','VD','VS','ZG','ZH'])
$$;

-- Stammdaten (E28) ------------------------------------------------------------------
alter table public.locations
  add column street text check (street is null or length(trim(street)) between 1 and 120),
  add column postal_code text check (postal_code is null or postal_code ~ '^[0-9]{4}$'),
  add column city text check (city is null or length(trim(city)) between 1 and 80),
  add column canton text not null default 'ZH' check (app.is_canton(canton)),
  add column lead_minutes integer not null default 30 check (lead_minutes between 0 and 240),
  add column trail_minutes integer not null default 30 check (trail_minutes between 0 and 240);
-- Der Kanton ist Pflicht und wird beim Anlegen immer angegeben (kein stiller Standard)
alter table public.locations alter column canton drop default;

-- Öffnungszeiten: Satz ab Datum, pro Wochentag Zeitspannen (E24) --------------------------
create table public.opening_hour_sets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  location_id uuid not null references public.locations (id) on delete restrict,
  valid_from date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opening_hour_sets_unique unique (location_id, valid_from)
);
comment on table public.opening_hour_sets is 'Öffnungszeiten ab Datum. Nur der jüngste Satz ist änderbar (E74).';

create table public.opening_hours (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  set_id uuid not null references public.opening_hour_sets (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),  -- 1 = Montag (ISO)
  starts time not null,
  ends time not null,
  constraint opening_hours_order check (starts < ends)
);
comment on table public.opening_hours is 'Zeitspannen eines Satzes. Ein Wochentag ohne Zeile ist geschlossen.';
create index opening_hours_set_idx on public.opening_hours (set_id, weekday, starts);

create trigger opening_hour_sets_updated_at before update on public.opening_hour_sets
  for each row execute function app.set_updated_at();
create trigger opening_hour_sets_audit after insert or update or delete on public.opening_hour_sets
  for each row execute function app.audit_row();
create trigger opening_hours_audit after insert or update or delete on public.opening_hours
  for each row execute function app.audit_row();

-- Fortschreiben statt ändern (E74): nur der jüngste Satz ist änderbar, neue kommen ans Ende
create function app.guard_opening_hour_set() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and exists (
    select 1 from public.opening_hour_sets s where s.location_id = old.location_id and s.valid_from > old.valid_from
  ) then
    raise exception 'Ältere Öffnungszeiten sind gesperrt' using errcode = 'P0001', hint = 'set_locked';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  new.company_id := (select l.company_id from public.locations l where l.id = new.location_id);
  if exists (
    select 1 from public.opening_hour_sets s
    where s.location_id = new.location_id and s.valid_from >= new.valid_from
      and (tg_op = 'INSERT' or s.id <> old.id)
  ) then
    raise exception 'Neue Öffnungszeiten gelten nach den letzten' using errcode = 'P0001', hint = 'set_not_latest';
  end if;
  return new;
end $$;
create trigger opening_hour_sets_guard before insert or update or delete on public.opening_hour_sets
  for each row execute function app.guard_opening_hour_set();

-- Zeilen eines gesperrten Satzes sind ebenfalls gesperrt
create function app.guard_opening_hours() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_set public.opening_hour_sets;
begin
  select * into v_set from public.opening_hour_sets where id = coalesce(new.set_id, old.set_id);
  if v_set.id is not null and exists (
    select 1 from public.opening_hour_sets s where s.location_id = v_set.location_id and s.valid_from > v_set.valid_from
  ) then
    raise exception 'Ältere Öffnungszeiten sind gesperrt' using errcode = 'P0001', hint = 'set_locked';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  new.company_id := v_set.company_id;
  return new;
end $$;
create trigger opening_hours_guard before insert or update or delete on public.opening_hours
  for each row execute function app.guard_opening_hours();

-- Feiertagsregeln der Kantone (E72): Referenzdaten der Plattform -------------------------
create table public.holiday_rules (
  key text primary key check (key ~ '^[a-z_]{2,40}$'),
  name text not null,
  rule text not null check (rule in ('fixed', 'easter', 'naefelser_fahrt', 'jeune_genevois', 'bettagsmontag')),
  month smallint check (month between 1 and 12),
  day smallint check (day between 1 and 31),
  easter_offset smallint,
  cantons text[] not null,
  sort smallint not null default 0,
  constraint holiday_rules_fields check (
    (rule = 'fixed' and month is not null and day is not null and easter_offset is null)
    or (rule = 'easter' and easter_offset is not null and month is null and day is null)
    or (rule not in ('fixed', 'easter') and month is null and day is null and easter_offset is null)
  )
);
comment on table public.holiday_rules is
  'Gesetzliche und verbreitete Feiertage pro Kanton (Vorschlag, E25/E72). Pflege durch den Entwickler per Migration.';

insert into public.holiday_rules (key, name, rule, month, day, easter_offset, cantons, sort) values
  ('neujahr', 'Neujahr', 'fixed', 1, 1, null,
    array['AG','AI','AR','BE','BL','BS','FR','GE','GL','GR','JU','LU','NE','NW','OW','SG','SH','SO','SZ','TG','TI','UR','VD','VS','ZG','ZH'], 10),
  ('berchtoldstag', 'Berchtoldstag', 'fixed', 1, 2, null,
    array['AG','BE','FR','GL','JU','LU','OW','SH','SO','TG','VD','ZG','ZH'], 20),
  ('dreikoenigstag', 'Heilige Drei Könige', 'fixed', 1, 6, null, array['SZ','TI','UR'], 30),
  ('republik_neuenburg', 'Jahrestag der Republik Neuenburg', 'fixed', 3, 1, null, array['NE'], 40),
  ('josefstag', 'Josefstag', 'fixed', 3, 19, null, array['NW','SZ','TI','UR','VS'], 50),
  ('naefelser_fahrt', 'Näfelser Fahrt', 'naefelser_fahrt', null, null, null, array['GL'], 60),
  ('karfreitag', 'Karfreitag', 'easter', null, null, -2,
    array['AG','AI','AR','BE','BL','BS','FR','GE','GL','GR','JU','LU','NE','NW','OW','SG','SH','SO','SZ','TG','UR','VD','ZG','ZH'], 70),
  ('ostermontag', 'Ostermontag', 'easter', null, null, 1,
    array['AG','AI','AR','BE','BL','BS','FR','GE','GL','GR','JU','LU','NE','NW','OW','SG','SH','SO','SZ','TG','TI','UR','VD','ZG','ZH'], 80),
  ('tag_der_arbeit', 'Tag der Arbeit', 'fixed', 5, 1, null, array['BL','BS','JU','NE','SH','TG','TI','ZH'], 90),
  ('auffahrt', 'Auffahrt', 'easter', null, null, 39,
    array['AG','AI','AR','BE','BL','BS','FR','GE','GL','GR','JU','LU','NE','NW','OW','SG','SH','SO','SZ','TG','TI','UR','VD','VS','ZG','ZH'], 100),
  ('pfingstmontag', 'Pfingstmontag', 'easter', null, null, 50,
    array['AG','AI','AR','BE','BL','BS','FR','GE','GL','GR','JU','LU','NE','NW','OW','SG','SH','SO','SZ','TG','TI','UR','VD','ZG','ZH'], 110),
  ('fronleichnam', 'Fronleichnam', 'easter', null, null, 60,
    array['AI','FR','JU','LU','NW','OW','SZ','TI','UR','VS','ZG'], 120),
  ('unabhaengigkeit_jura', 'Jurassischer Unabhängigkeitstag', 'fixed', 6, 23, null, array['JU'], 130),
  ('peter_und_paul', 'Peter und Paul', 'fixed', 6, 29, null, array['TI'], 140),
  ('bundesfeier', 'Bundesfeier', 'fixed', 8, 1, null,
    array['AG','AI','AR','BE','BL','BS','FR','GE','GL','GR','JU','LU','NE','NW','OW','SG','SH','SO','SZ','TG','TI','UR','VD','VS','ZG','ZH'], 150),
  ('mariae_himmelfahrt', 'Mariä Himmelfahrt', 'fixed', 8, 15, null,
    array['AI','FR','JU','LU','NW','OW','SZ','TI','UR','VS','ZG'], 160),
  ('jeune_genevois', 'Genfer Bettag', 'jeune_genevois', null, null, null, array['GE'], 170),
  ('bettagsmontag', 'Bettagsmontag', 'bettagsmontag', null, null, null, array['VD'], 180),
  ('bruder_klaus', 'Bruder Klaus', 'fixed', 9, 25, null, array['OW'], 190),
  ('allerheiligen', 'Allerheiligen', 'fixed', 11, 1, null,
    array['AI','FR','GL','JU','LU','NW','OW','SG','SZ','TI','UR','VS','ZG'], 200),
  ('mariae_empfaengnis', 'Mariä Empfängnis', 'fixed', 12, 8, null,
    array['AI','FR','LU','NW','OW','SZ','TI','UR','VS','ZG'], 210),
  ('weihnachten', 'Weihnachten', 'fixed', 12, 25, null,
    array['AG','AI','AR','BE','BL','BS','FR','GE','GL','GR','JU','LU','NE','NW','OW','SG','SH','SO','SZ','TG','TI','UR','VD','VS','ZG','ZH'], 220),
  ('stephanstag', 'Stephanstag', 'fixed', 12, 26, null,
    array['AG','AI','AR','BE','BL','BS','FR','GL','GR','LU','NW','OW','SG','SH','SO','SZ','TG','TI','UR','ZG','ZH'], 230),
  ('restauration_genf', 'Wiederherstellung der Republik Genf', 'fixed', 12, 31, null, array['GE'], 240);

-- Ostersonntag (gregorianisch, Algorithmus nach Meeus/Jones/Butcher)
create function app.easter(p_year integer) returns date
language plpgsql immutable set search_path = '' as $$
declare
  a integer := p_year % 19;
  b integer := p_year / 100;
  c integer := p_year % 100;
  d integer := b / 4;
  e integer := b % 4;
  f integer := (b + 8) / 25;
  g integer := (b - f + 1) / 3;
  h integer := (19 * a + b - d - g + 15) % 30;
  i integer := c / 4;
  k integer := c % 4;
  l integer := (32 + 2 * e + 2 * i - h - k) % 7;
  m integer := (a + 11 * h + 22 * l) / 451;
begin
  return make_date(p_year, (h + l - 7 * m + 114) / 31, ((h + l - 7 * m + 114) % 31) + 1);
end $$;

-- Datum einer Regel in einem Jahr (null, wenn es das Datum nicht gibt)
create function app.holiday_date(r public.holiday_rules, p_year integer) returns date
language plpgsql immutable set search_path = '' as $$
declare
  v_date date;
  v_easter date := app.easter(p_year);
begin
  case r.rule
    when 'fixed' then
      v_date := make_date(p_year, r.month, r.day);
    when 'easter' then
      v_date := v_easter + r.easter_offset;
    when 'naefelser_fahrt' then
      -- erster Donnerstag im April; fällt er in die Karwoche, eine Woche später
      v_date := make_date(p_year, 4, 1);
      v_date := v_date + ((4 - extract(isodow from v_date)::integer + 7) % 7);
      if v_date between v_easter - 7 and v_easter + 1 then
        v_date := v_date + 7;
      end if;
    when 'jeune_genevois' then
      -- Donnerstag nach dem ersten Sonntag im September
      v_date := make_date(p_year, 9, 1);
      v_date := v_date + ((7 - extract(isodow from v_date)::integer) % 7) + 4;
    when 'bettagsmontag' then
      -- Montag nach dem dritten Sonntag im September
      v_date := make_date(p_year, 9, 1);
      v_date := v_date + ((7 - extract(isodow from v_date)::integer) % 7) + 14 + 1;
  end case;
  return v_date;
exception when datetime_field_overflow then
  return null;
end $$;

-- Feiertage eines Kantons in einem Jahr
create function public.canton_holidays(p_canton text, p_year integer)
returns table (holiday_key text, name text, day date)
language sql stable set search_path = '' as $$
  select r.key, r.name, app.holiday_date(r, p_year)
  from public.holiday_rules r
  where p_canton = any (r.cantons) and p_year between 1900 and 2199
  order by 3, r.sort
$$;

-- Ausnahmen (E26) und Feiertagswahl (E71) -------------------------------------------------
-- Art: closed = geschlossen, hours = abweichende Zeiten, regular = reguläre Zeiten trotz
-- Feiertag (nur für Feiertage). Eine Feiertagswahl ist eine Ausnahme mit holiday_key; ohne
-- Wahl gilt der Feiertag als geschlossen (E71). Gespeichert wird nur die Abweichung (E75).
create type public.exception_kind as enum ('closed', 'hours', 'regular');

create table public.location_exceptions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  location_id uuid not null references public.locations (id) on delete restrict,
  date_from date not null,
  date_to date not null,
  kind public.exception_kind not null,
  label text not null check (length(trim(label)) between 1 and 80),
  is_holiday boolean not null default false,
  holiday_key text references public.holiday_rules (key) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint location_exceptions_range check (date_to >= date_from and date_to - date_from <= 365),
  constraint location_exceptions_regular check (kind <> 'regular' or holiday_key is not null),
  constraint location_exceptions_holiday_day check (holiday_key is null or (date_from = date_to and is_holiday)),
  constraint location_exceptions_no_overlap exclude using gist (
    location_id with =, daterange(date_from, date_to, '[]') with &&
  )
);
comment on table public.location_exceptions is
  'Ausnahmen pro Standort und Feiertagswahl (holiday_key). Gehen den regulären Zeiten vor.';
create index location_exceptions_location_idx on public.location_exceptions (location_id, date_from);

create table public.location_exception_hours (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  exception_id uuid not null references public.location_exceptions (id) on delete cascade,
  starts time not null,
  ends time not null,
  constraint location_exception_hours_order check (starts < ends)
);
create index location_exception_hours_idx on public.location_exception_hours (exception_id, starts);

create function app.location_exceptions_company() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.company_id := (select l.company_id from public.locations l where l.id = new.location_id);
  return new;
end $$;
create trigger location_exceptions_company before insert or update on public.location_exceptions
  for each row execute function app.location_exceptions_company();
create function app.location_exception_hours_company() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.company_id := (select e.company_id from public.location_exceptions e where e.id = new.exception_id);
  return new;
end $$;
create trigger location_exception_hours_company before insert or update on public.location_exception_hours
  for each row execute function app.location_exception_hours_company();
create trigger location_exceptions_updated_at before update on public.location_exceptions
  for each row execute function app.set_updated_at();
create trigger location_exceptions_audit after insert or update or delete on public.location_exceptions
  for each row execute function app.audit_row();
create trigger location_exception_hours_audit after insert or update or delete on public.location_exception_hours
  for each row execute function app.audit_row();

-- Rechte ----------------------------------------------------------------------------
insert into app.role_permissions (role, action) values
  ('company_admin', 'location.view'), ('sales_manager', 'location.view'),
  ('regional_manager', 'location.view'), ('shop_manager', 'location.view'),
  ('company_admin', 'location.edit'), ('sales_manager', 'location.edit'), ('regional_manager', 'location.edit');

-- RLS -------------------------------------------------------------------------------
alter table public.opening_hour_sets enable row level security;
alter table public.opening_hours enable row level security;
alter table public.holiday_rules enable row level security;
alter table public.location_exceptions enable row level security;
alter table public.location_exception_hours enable row level security;

revoke all on public.opening_hour_sets, public.opening_hours, public.holiday_rules,
  public.location_exceptions, public.location_exception_hours from anon, authenticated;
grant select on public.opening_hour_sets, public.opening_hours, public.holiday_rules,
  public.location_exceptions, public.location_exception_hours to authenticated;
grant all on public.opening_hour_sets, public.opening_hours, public.holiday_rules,
  public.location_exceptions, public.location_exception_hours to service_role;

-- Wie der Standort (RLS der Standorte greift in der Unterabfrage)
create policy opening_hour_sets_select on public.opening_hour_sets for select to authenticated
  using (exists (select 1 from public.locations l where l.id = location_id));
create policy opening_hours_select on public.opening_hours for select to authenticated
  using (exists (select 1 from public.opening_hour_sets s where s.id = set_id));
create policy location_exceptions_select on public.location_exceptions for select to authenticated
  using (exists (select 1 from public.locations l where l.id = location_id));
create policy location_exception_hours_select on public.location_exception_hours for select to authenticated
  using (exists (select 1 from public.location_exceptions e where e.id = exception_id));
-- Referenzdaten: alle Angemeldeten lesen
create policy holiday_rules_select on public.holiday_rules for select to authenticated using (true);

-- Tagesansicht: die eine Logik für Oberfläche und Planung --------------------------------
-- Vorrang: Ausnahme (inkl. Feiertagswahl) → Feiertag (geschlossen) → reguläre Zeiten.
-- Läuft mit den Rechten des Aufrufers (RLS); unsichtbare Standorte liefern nichts.
create function public.location_days(p_location uuid, p_from date, p_to date)
returns table (
  day date,
  is_open boolean,
  spans jsonb,          -- [["09:00","12:00"],["13:30","18:30"]]
  source text,          -- exception | holiday | regular | none
  label text,           -- Bezeichnung der Ausnahme oder des Feiertags
  holiday_key text,     -- Feiertag an diesem Tag (auch wenn reguläre Zeiten gewählt)
  exception_id uuid
)
language plpgsql stable set search_path = '' as $$
declare
  v_location public.locations;
begin
  if p_to < p_from or p_to - p_from > 400 then
    raise exception 'Zeitraum höchstens 400 Tage' using errcode = '22023', hint = 'range';
  end if;
  select * into v_location from public.locations where id = p_location;
  if v_location.id is null then
    return;
  end if;

  return query
  with days as (
    select d::date as day from generate_series(p_from, p_to, interval '1 day') d
  ),
  holidays as (
    select h.holiday_key, h.name, h.day
    from generate_series(extract(year from p_from)::integer, extract(year from p_to)::integer) y
    cross join lateral public.canton_holidays(v_location.canton, y) h
  ),
  exc as (
    select ds.day, e.id, e.kind, e.label
    from days ds
    join public.location_exceptions e
      on e.location_id = p_location and ds.day between e.date_from and e.date_to
  ),
  regular as (
    select ds.day,
           (select s.id from public.opening_hour_sets s
             where s.location_id = p_location and s.valid_from <= ds.day
             order by s.valid_from desc limit 1) as set_id
    from days ds
  )
  select ds.day,
         case
           when x.id is not null and x.kind = 'closed' then false
           when x.id is not null and x.kind = 'hours' then true
           when x.id is null and hd.holiday_key is not null then false
           else exists (select 1 from public.opening_hours o where o.set_id = r.set_id and o.weekday = extract(isodow from ds.day))
         end,
         case
           when x.id is not null and x.kind = 'closed' then '[]'::jsonb
           when x.id is not null and x.kind = 'hours' then coalesce((
             select jsonb_agg(jsonb_build_array(to_char(h.starts, 'HH24:MI'), to_char(h.ends, 'HH24:MI')) order by h.starts)
             from public.location_exception_hours h where h.exception_id = x.id), '[]'::jsonb)
           when x.id is null and hd.holiday_key is not null then '[]'::jsonb
           else coalesce((
             select jsonb_agg(jsonb_build_array(to_char(o.starts, 'HH24:MI'), to_char(o.ends, 'HH24:MI')) order by o.starts)
             from public.opening_hours o where o.set_id = r.set_id and o.weekday = extract(isodow from ds.day)), '[]'::jsonb)
         end,
         case
           when x.id is not null and x.kind <> 'regular' then 'exception'
           when x.id is null and hd.holiday_key is not null then 'holiday'
           when r.set_id is null then 'none'
           else 'regular'
         end,
         case
           when x.id is not null then x.label
           when hd.holiday_key is not null then hd.name
         end,
         hd.holiday_key,
         x.id
  from days ds
  left join exc x on x.day = ds.day
  left join lateral (select h.holiday_key, h.name from holidays h where h.day = ds.day limit 1) hd on true
  left join regular r on r.day = ds.day
  order by ds.day;
end $$;

-- Funktionen für Änderungen (Rechte in der Datenbank geprüft) -------------------------------

-- Darf ich die Details dieses Standorts pflegen?
create function app.require_location_edit(p_location uuid) returns public.locations
language plpgsql stable security definer set search_path = '' as $$
declare
  v_location public.locations;
begin
  select * into v_location from public.locations where id = p_location;
  perform app.require(v_location.company_id = app.current_company_id()
    and app.can('location.edit', app.location_path(p_location)));
  return v_location;
end $$;

-- Zeitspannen aus JSON lesen und prüfen: [["09:00","12:00"], …], höchstens drei, ohne
-- Überschneidung, im 5-Minuten-Raster
create function app.parse_spans(p_spans jsonb) returns table (starts time, ends time)
language plpgsql immutable set search_path = '' as $$
declare
  v_item jsonb;
  v_prev time;
  v_starts time;
  v_ends time;
begin
  if p_spans is null or jsonb_typeof(p_spans) <> 'array' or jsonb_array_length(p_spans) > 3 then
    raise exception 'Ungültige Zeitspannen' using errcode = '22023', hint = 'spans_invalid';
  end if;
  for v_item in
    select x from jsonb_array_elements(p_spans) x order by (x ->> 0)
  loop
    if jsonb_typeof(v_item) <> 'array' or jsonb_array_length(v_item) <> 2
       or (v_item ->> 0) !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or (v_item ->> 1) !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      raise exception 'Ungültige Zeitspannen' using errcode = '22023', hint = 'spans_invalid';
    end if;
    v_starts := (v_item ->> 0)::time;
    v_ends := (v_item ->> 1)::time;
    if v_starts >= v_ends then
      raise exception 'Zeitspanne endet vor dem Beginn' using errcode = '22023', hint = 'span_order';
    end if;
    if extract(minute from v_starts)::integer % 5 <> 0 or extract(minute from v_ends)::integer % 5 <> 0 then
      raise exception 'Zeiten im 5-Minuten-Raster' using errcode = '22023', hint = 'span_grid';
    end if;
    if v_prev is not null and v_starts < v_prev then
      raise exception 'Zeitspannen überschneiden sich' using errcode = '22023', hint = 'span_overlap';
    end if;
    v_prev := v_ends;
    starts := v_starts;
    ends := v_ends;
    return next;
  end loop;
end $$;

revoke all on function app.is_canton(text), app.easter(integer), app.holiday_date(public.holiday_rules, integer),
  app.require_location_edit(uuid), app.parse_spans(jsonb) from public;
grant execute on function app.is_canton(text), app.easter(integer), app.holiday_date(public.holiday_rules, integer),
  app.require_location_edit(uuid), app.parse_spans(jsonb) to authenticated, service_role;

-- Standort anlegen: jetzt mit Kanton (ersetzt Fassung aus Etappe 2)
drop function public.create_location(uuid, text, text);
create function public.create_location(p_unit uuid, p_name text, p_short_code text, p_canton text)
returns public.locations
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
  if not coalesce(app.is_canton(p_canton), false) then
    raise exception 'Kanton fehlt' using errcode = '22023', hint = 'canton';
  end if;
  insert into public.locations (company_id, org_unit_id, name, short_code, canton)
  values (v_unit.company_id, p_unit, trim(p_name), trim(p_short_code), p_canton)
  returning * into v_location;
  return v_location;
exception when unique_violation then
  raise exception 'Kürzel bereits vergeben' using errcode = 'P0001', hint = 'code_taken';
end $$;

-- Name und Kürzel: ab Regionalleiter im Ast (Matrix Block 2), ersetzt Fassung aus Etappe 2
create or replace function public.update_location(p_location uuid, p_name text, p_short_code text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_location_edit(p_location);
  update public.locations set name = trim(p_name), short_code = trim(p_short_code) where id = p_location;
exception when unique_violation then
  raise exception 'Kürzel bereits vergeben' using errcode = 'P0001', hint = 'code_taken';
end $$;

-- Stammdaten (E28)
create function public.update_location_details(
  p_location uuid, p_name text, p_short_code text, p_street text, p_postal_code text, p_city text,
  p_canton text, p_lead_minutes integer, p_trail_minutes integer
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_location_edit(p_location);
  if not coalesce(app.is_canton(p_canton), false) then
    raise exception 'Kanton fehlt' using errcode = '22023', hint = 'canton';
  end if;
  update public.locations
    set name = trim(p_name), short_code = trim(p_short_code),
        street = nullif(trim(p_street), ''), postal_code = nullif(trim(p_postal_code), ''),
        city = nullif(trim(p_city), ''), canton = p_canton,
        lead_minutes = p_lead_minutes, trail_minutes = p_trail_minutes
    where id = p_location;
exception when unique_violation then
  raise exception 'Kürzel bereits vergeben' using errcode = 'P0001', hint = 'code_taken';
end $$;

-- Öffnungszeiten speichern: p_set null = neuer Satz ab Datum, sonst den jüngsten korrigieren.
-- p_week: {"1": [["09:00","19:00"]], …, "7": []}; fehlender Tag = geschlossen
create function public.save_opening_hours(p_location uuid, p_set uuid, p_valid_from date, p_week jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_set public.opening_hour_sets;
  v_day integer;
begin
  perform app.require_location_edit(p_location);
  if p_valid_from is null then
    raise exception 'Gültig ab fehlt' using errcode = '22023', hint = 'valid_from';
  end if;
  if p_week is null or jsonb_typeof(p_week) <> 'object'
     or exists (select 1 from jsonb_object_keys(p_week) k where k !~ '^[1-7]$') then
    raise exception 'Ungültige Wochenzeiten' using errcode = '22023', hint = 'spans_invalid';
  end if;

  if p_set is null then
    insert into public.opening_hour_sets (company_id, location_id, valid_from)
    values ((select company_id from public.locations where id = p_location), p_location, p_valid_from)
    returning * into v_set;
  else
    select * into v_set from public.opening_hour_sets where id = p_set and location_id = p_location;
    if v_set.id is null then
      raise exception 'Öffnungszeiten nicht gefunden' using errcode = 'P0002';
    end if;
    delete from public.opening_hours where set_id = v_set.id;  -- Trigger sperrt ältere Sätze
    update public.opening_hour_sets set valid_from = p_valid_from where id = v_set.id;
  end if;

  for v_day in 1..7 loop
    insert into public.opening_hours (company_id, set_id, weekday, starts, ends)
    select v_set.company_id, v_set.id, v_day, s.starts, s.ends
    from app.parse_spans(coalesce(p_week -> v_day::text, '[]'::jsonb)) s;
  end loop;
  return v_set.id;
exception when unique_violation then
  raise exception 'Neue Öffnungszeiten gelten nach den letzten' using errcode = 'P0001', hint = 'set_not_latest';
end $$;

create function public.delete_opening_hours(p_set uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_set public.opening_hour_sets;
begin
  select * into v_set from public.opening_hour_sets where id = p_set;
  perform app.require(v_set.id is not null);
  perform app.require_location_edit(v_set.location_id);
  delete from public.opening_hour_sets where id = p_set;
end $$;

-- Ausnahme speichern (p_id null = neu). Feiertagswahl geht über set_holiday_choice.
create function public.save_location_exception(
  p_location uuid, p_id uuid, p_date_from date, p_date_to date, p_kind public.exception_kind,
  p_label text, p_is_holiday boolean, p_spans jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform app.require_location_edit(p_location);
  if p_kind not in ('closed', 'hours') then
    raise exception 'Ungültige Art' using errcode = '22023', hint = 'kind';
  end if;
  if p_date_from is null or p_date_to is null or p_date_to < p_date_from then
    raise exception 'Datum bis liegt vor Datum von' using errcode = '22023', hint = 'date_order';
  end if;
  if p_date_to - p_date_from > 365 then
    raise exception 'Höchstens ein Jahr' using errcode = '22023', hint = 'range';
  end if;
  if p_kind = 'hours' and jsonb_array_length(coalesce(p_spans, '[]'::jsonb)) = 0 then
    raise exception 'Zeiten fehlen' using errcode = '22023', hint = 'spans_required';
  end if;

  if p_id is null then
    insert into public.location_exceptions (company_id, location_id, date_from, date_to, kind, label, is_holiday)
    values ((select company_id from public.locations where id = p_location), p_location, p_date_from, p_date_to,
            p_kind, trim(p_label), coalesce(p_is_holiday, false))
    returning id into v_id;
  else
    update public.location_exceptions
      set date_from = p_date_from, date_to = p_date_to, kind = p_kind, label = trim(p_label),
          is_holiday = coalesce(p_is_holiday, false)
      where id = p_id and location_id = p_location and holiday_key is null
      returning id into v_id;
    if v_id is null then
      raise exception 'Ausnahme nicht gefunden' using errcode = 'P0002';
    end if;
    delete from public.location_exception_hours where exception_id = v_id;
  end if;

  if p_kind = 'hours' then
    insert into public.location_exception_hours (company_id, exception_id, starts, ends)
    select (select company_id from public.locations where id = p_location), v_id, s.starts, s.ends
    from app.parse_spans(p_spans) s;
  end if;
  return v_id;
exception when exclusion_violation then
  raise exception 'Überschneidet sich mit einer anderen Ausnahme' using errcode = 'P0001', hint = 'overlap';
end $$;

create function public.delete_location_exception(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_exc public.location_exceptions;
begin
  select * into v_exc from public.location_exceptions where id = p_id;
  perform app.require(v_exc.id is not null);
  perform app.require_location_edit(v_exc.location_id);
  delete from public.location_exceptions where id = p_id;
end $$;

-- Feiertagswahl (E71): closed = Standard (Wahl löschen), hours = geöffnet mit Zeiten,
-- regular = reguläre Öffnungszeiten
create function public.set_holiday_choice(p_location uuid, p_holiday_key text, p_day date, p_choice text, p_spans jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_location public.locations;
  v_name text;
  v_id uuid;
begin
  v_location := app.require_location_edit(p_location);
  select h.name into v_name
  from public.canton_holidays(v_location.canton, extract(year from p_day)::integer) h
  where h.holiday_key = p_holiday_key and h.day = p_day;
  if v_name is null then
    raise exception 'Kein Feiertag an diesem Tag' using errcode = '22023', hint = 'no_holiday';
  end if;
  if p_choice not in ('closed', 'hours', 'regular') then
    raise exception 'Ungültige Wahl' using errcode = '22023', hint = 'kind';
  end if;
  if p_choice = 'hours' and jsonb_array_length(coalesce(p_spans, '[]'::jsonb)) = 0 then
    raise exception 'Zeiten fehlen' using errcode = '22023', hint = 'spans_required';
  end if;

  delete from public.location_exceptions
    where location_id = p_location and holiday_key = p_holiday_key and date_from = p_day;
  if p_choice = 'closed' then
    return;
  end if;

  insert into public.location_exceptions (company_id, location_id, date_from, date_to, kind, label, is_holiday, holiday_key)
  values (v_location.company_id, p_location, p_day, p_day, p_choice::public.exception_kind, v_name, true, p_holiday_key)
  returning id into v_id;
  if p_choice = 'hours' then
    insert into public.location_exception_hours (company_id, exception_id, starts, ends)
    select v_location.company_id, v_id, s.starts, s.ends from app.parse_spans(p_spans) s;
  end if;
exception when exclusion_violation then
  raise exception 'An diesem Tag besteht bereits eine Ausnahme' using errcode = 'P0001', hint = 'overlap';
end $$;

revoke all on function public.create_location(uuid, text, text, text), public.update_location(uuid, text, text),
  public.update_location_details(uuid, text, text, text, text, text, text, integer, integer),
  public.save_opening_hours(uuid, uuid, date, jsonb), public.delete_opening_hours(uuid),
  public.save_location_exception(uuid, uuid, date, date, public.exception_kind, text, boolean, jsonb),
  public.delete_location_exception(uuid), public.set_holiday_choice(uuid, text, date, text, jsonb),
  public.location_days(uuid, date, date), public.canton_holidays(text, integer) from public, anon;
grant execute on function public.create_location(uuid, text, text, text), public.update_location(uuid, text, text),
  public.update_location_details(uuid, text, text, text, text, text, text, integer, integer),
  public.save_opening_hours(uuid, uuid, date, jsonb), public.delete_opening_hours(uuid),
  public.save_location_exception(uuid, uuid, date, date, public.exception_kind, text, boolean, jsonb),
  public.delete_location_exception(uuid), public.set_holiday_choice(uuid, text, date, text, jsonb),
  public.location_days(uuid, date, date), public.canton_holidays(text, integer) to authenticated, service_role;
