-- storeforce – Etappe 5: Planung I
-- Planungsregeln pro Unternehmen (E42, E77), Schichtvorlagen nach Ebene (E79), Planwochen und
-- Schichten (Block 6), Doppelbuchungssperre in der Datenbank (E38), Konfliktprüfung als zentrale,
-- berechnete Funktion (E76, E81), Stunden vs. Pensum anteilig pro Kalendertag (E80).
-- Schichten enden spätestens um 24:00 am selben Tag (E78).

-- Planungsregeln (E42, E77) -------------------------------------------------------------
alter table public.companies
  add column rest_hours numeric(3, 1) not null default 11 check (rest_hours between 8 and 24),
  add column max_consecutive_days integer not null default 6 check (max_consecutive_days between 1 and 13),
  add column max_weekly_hours numeric(4, 1) not null default 50 check (max_weekly_hours between 1 and 80),
  add column hours_deviation_pct integer not null default 10 check (hours_deviation_pct between 0 and 100);

-- Hilfsfunktionen für Zeiten -----------------------------------------------------------

-- Gültige Schichtzeit: Beginn vor Ende, Ende höchstens 24:00, 5-Minuten-Raster (E78)
create function app.valid_shift_time(p_starts time, p_ends time) returns boolean
language sql immutable set search_path = '' as $$
  select p_starts is not null and p_ends is not null
    and p_starts < p_ends and p_ends <= time '24:00'
    and extract(second from p_starts) = 0 and extract(second from p_ends) = 0
    and extract(minute from p_starts)::integer % 5 = 0 and extract(minute from p_ends)::integer % 5 = 0
$$;

-- Minuten seit Mitternacht (24:00 = 1440)
create function app.minute_of(p_time time) returns integer
language sql immutable set search_path = '' as $$
  select (extract(epoch from p_time) / 60)::integer
$$;

-- Pause nach Arbeitsgesetz, bezogen auf die Arbeitszeit ohne Pause (E34)
create function app.legal_break(p_work_minutes integer) returns integer
language sql immutable set search_path = '' as $$
  select case
    when p_work_minutes > 540 then 60
    when p_work_minutes > 420 then 30
    when p_work_minutes > 330 then 15
    else 0
  end
$$;

-- Vorschlag: kleinste übliche Pause, die für die verbleibende Arbeitszeit reicht
create function app.suggest_break(p_span_minutes integer) returns integer
language sql immutable set search_path = '' as $$
  select coalesce(
    (select b from unnest(array[0, 15, 30, 60]) b
     where b < p_span_minutes and b >= app.legal_break(p_span_minutes - b)
     order by b limit 1),
    0)
$$;

-- Montag der Kalenderwoche
create function app.week_start(p_day date) returns date
language sql immutable set search_path = '' as $$
  select p_day - (extract(isodow from p_day)::integer - 1)
$$;

-- Schichtvorlagen (E79) ------------------------------------------------------------------
create table public.shift_templates (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  location_id uuid references public.locations (id) on delete restrict,  -- leer = Unternehmensvorlage
  name text not null check (length(trim(name)) between 1 and 40),
  starts time not null,
  ends time not null,
  break_minutes integer not null default 0 check (break_minutes between 0 and 180),
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shift_templates_times check (app.valid_shift_time(starts, ends)),
  constraint shift_templates_break check (break_minutes < app.minute_of(ends) - app.minute_of(starts))
);
comment on table public.shift_templates is
  'Schichtvorlagen: Unternehmen (location_id leer) oder Filiale. Nie löschen, nur deaktivieren.';
create unique index shift_templates_name_unique on public.shift_templates
  (company_id, coalesce(location_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(trim(name))) where active;
create index shift_templates_location_idx on public.shift_templates (location_id);

create function app.shift_templates_company() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.location_id is not null then
    new.company_id := (select l.company_id from public.locations l where l.id = new.location_id);
  end if;
  if tg_op = 'UPDATE' and new.location_id is distinct from old.location_id then
    raise exception 'Die Ebene einer Vorlage bleibt fest' using errcode = 'P0001', hint = 'template_level';
  end if;
  return new;
end $$;
create trigger shift_templates_company before insert or update on public.shift_templates
  for each row execute function app.shift_templates_company();
create trigger shift_templates_updated_at before update on public.shift_templates
  for each row execute function app.set_updated_at();
create trigger shift_templates_audit after insert or update or delete on public.shift_templates
  for each row execute function app.audit_row();

-- Planwochen (Status pro Filiale × Woche, Block 6) ---------------------------------------
create type public.plan_status as enum ('draft', 'published', 'changed');

create table public.plan_weeks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  location_id uuid not null references public.locations (id) on delete restrict,
  week_start date not null check (extract(isodow from week_start) = 1),
  status public.plan_status not null default 'draft',
  version integer not null default 0,  -- Anzahl Veröffentlichungen (Etappe 6)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plan_weeks_unique unique (location_id, week_start)
);
comment on table public.plan_weeks is 'Wochenplan einer Filiale: Entwurf, veröffentlicht oder mit offenen Änderungen.';

create trigger plan_weeks_updated_at before update on public.plan_weeks
  for each row execute function app.set_updated_at();
create trigger plan_weeks_audit after insert or update or delete on public.plan_weeks
  for each row execute function app.audit_row();

-- Schichten (Arbeitsstand) -------------------------------------------------------------------
create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  location_id uuid not null references public.locations (id) on delete restrict,
  plan_week_id uuid not null references public.plan_weeks (id) on delete restrict,
  day date not null,
  starts time not null,
  ends time not null,
  break_minutes integer not null default 0 check (break_minutes between 0 and 180),
  employee_id uuid references public.employees (id) on delete restrict,  -- leer = offene Schicht
  template_id uuid references public.shift_templates (id) on delete restrict,
  version integer not null default 1,   -- für gleichzeitiges Bearbeiten (Block 6)
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shifts_times check (app.valid_shift_time(starts, ends)),
  constraint shifts_break check (break_minutes < app.minute_of(ends) - app.minute_of(starts)),
  -- Dieselbe Person nie zweimal zur selben Zeit, über alle Filialen (E38)
  constraint shifts_no_double_booking exclude using gist (
    employee_id with =, tsrange(day + starts, day + ends) with &&
  ) where (employee_id is not null)
);
comment on table public.shifts is 'Schichten (Arbeitsstand der Planung). Ohne Mitarbeiter = offene Schicht.';
create index shifts_location_day_idx on public.shifts (location_id, day);
create index shifts_employee_day_idx on public.shifts (employee_id, day) where employee_id is not null;
create index shifts_week_idx on public.shifts (plan_week_id);

-- Unternehmen, Planwoche und Version setzen; Mitarbeiter gehört zum selben Unternehmen
create function app.shifts_prepare() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_week uuid;
begin
  if tg_op = 'UPDATE' and new.location_id <> old.location_id then
    raise exception 'Die Filiale einer Schicht bleibt fest' using errcode = 'P0001', hint = 'shift_location';
  end if;
  new.company_id := (select l.company_id from public.locations l where l.id = new.location_id);
  if new.employee_id is not null and not exists (
    select 1 from public.employees e where e.id = new.employee_id and e.company_id = new.company_id
  ) then
    raise exception 'Mitarbeiter gehört zu einem anderen Unternehmen' using errcode = 'P0001';
  end if;

  select w.id into v_week from public.plan_weeks w
    where w.location_id = new.location_id and w.week_start = app.week_start(new.day);
  if v_week is null then
    insert into public.plan_weeks (company_id, location_id, week_start)
    values (new.company_id, new.location_id, app.week_start(new.day))
    on conflict (location_id, week_start) do update set updated_at = now()
    returning id into v_week;
  end if;
  new.plan_week_id := v_week;

  if tg_op = 'UPDATE' then
    new.version := old.version + 1;
  end if;
  return new;
end $$;
create trigger shifts_prepare before insert or update on public.shifts
  for each row execute function app.shifts_prepare();

-- Änderungen an veröffentlichten Wochen werden zu „offenen Änderungen“ (Block 6, ab Etappe 6)
create function app.shifts_mark_week() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.plan_weeks set status = 'changed'
    where status = 'published'
      and id in (select (to_jsonb(new) ->> 'plan_week_id')::uuid union select (to_jsonb(old) ->> 'plan_week_id')::uuid);
  return null;
end $$;
create trigger shifts_mark_week after insert or update or delete on public.shifts
  for each row execute function app.shifts_mark_week();

create trigger shifts_updated_at before update on public.shifts
  for each row execute function app.set_updated_at();
create trigger shifts_audit after insert or update or delete on public.shifts
  for each row execute function app.audit_row();

-- Rechte ------------------------------------------------------------------------------------
insert into app.role_permissions (role, action) values
  ('company_admin', 'plan.view'), ('company_admin', 'plan.edit'),
  ('sales_manager', 'plan.view'), ('sales_manager', 'plan.edit'),
  ('regional_manager', 'plan.view'), ('regional_manager', 'plan.edit'),
  ('shop_manager', 'plan.view'), ('shop_manager', 'plan.edit');

-- Planung einer Filiale sehen (Support: nur lesen)
create function app.plan_visible(p_company uuid, p_location uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.has_support_access(p_company) or (
    p_company = app.current_company_id() and app.can('plan.view', app.location_path(p_location))
  )
$$;

-- Plant die Person irgendwo? (für Unternehmensvorlagen)
create function app.plans_somewhere(p_company uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.has_support_access(p_company) or (
    p_company = app.current_company_id() and exists (
      select 1 from app.my_assignments() a
      join app.role_permissions p on p.role = a.role and p.action = 'plan.view'
    )
  )
$$;

create function app.require_plan_edit(p_location uuid) returns public.locations
language plpgsql stable security definer set search_path = '' as $$
declare
  v_location public.locations;
begin
  select * into v_location from public.locations where id = p_location;
  perform app.require(v_location.company_id = app.current_company_id()
    and app.can('plan.edit', app.location_path(p_location)));
  return v_location;
end $$;

-- RLS ---------------------------------------------------------------------------------------
alter table public.shift_templates enable row level security;
alter table public.plan_weeks enable row level security;
alter table public.shifts enable row level security;

revoke all on public.shift_templates, public.plan_weeks, public.shifts from anon, authenticated;
grant select on public.shift_templates, public.plan_weeks, public.shifts to authenticated;
grant all on public.shift_templates, public.plan_weeks, public.shifts to service_role;

create policy shift_templates_select on public.shift_templates for select to authenticated
  using (case when location_id is null then app.plans_somewhere(company_id)
              else app.plan_visible(company_id, location_id) end);
create policy plan_weeks_select on public.plan_weeks for select to authenticated
  using (app.plan_visible(company_id, location_id));
create policy shifts_select on public.shifts for select to authenticated
  using (app.plan_visible(company_id, location_id));

-- Stunden vs. Pensum (E80) ---------------------------------------------------------------------

-- Geplante Arbeitszeit (ohne Pause) über alle Filialen
create function app.planned_minutes(p_employee uuid, p_from date, p_to date, p_exclude uuid default null)
returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(app.minute_of(s.ends) - app.minute_of(s.starts) - s.break_minutes), 0)::integer
  from public.shifts s
  where s.employee_id = p_employee and s.day between p_from and p_to
    and s.id is distinct from p_exclude
$$;

-- Sollzeit: Pensum × Sollarbeitszeit, zu je 1/7 auf die Kalendertage mit Anstellung verteilt
create function app.target_minutes(p_employee uuid, p_from date, p_to date) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(round(sum(t.pensum_pct / 100 * c.weekly_hours * 60 / 7)), 0)::integer
  from generate_series(p_from, p_to, interval '1 day') d
  join public.employees e on e.id = p_employee
  join public.companies c on c.id = e.company_id
  cross join lateral (
    select x.kind, x.pensum_pct from public.employment_terms x
    where x.employee_id = e.id and x.valid_from <= d::date
    order by x.valid_from desc limit 1
  ) t
  where e.active and d::date >= e.entry_date and (e.exit_date is null or d::date <= e.exit_date)
    and t.kind = 'salaried'
$$;

-- Anstellung an einem Tag (sonst die erste)
create function app.term_at(p_employee uuid, p_day date) returns public.employment_terms
language sql stable security definer set search_path = '' as $$
  select x.* from public.employment_terms x
  where x.employee_id = p_employee
  order by (x.valid_from <= p_day) desc, case when x.valid_from <= p_day then x.valid_from end desc nulls last, x.valid_from
  limit 1
$$;

-- Zeilen des Wochenplans: eigene Mitarbeiter der Filiale (in der Woche angestellt) und alle mit
-- Schichten in dieser Woche, mit geplanten Stunden und Soll für Woche und Monat. Der Monat ist
-- der Monat des Donnerstags (wie bei der Kalenderwoche).
create function public.plan_hours(p_location uuid, p_week_start date)
returns table (
  employee_id uuid, first_name text, last_name text, home boolean,
  kind public.employment_kind, pensum_pct numeric, min_hours_month numeric, max_hours_month numeric,
  week_planned integer, week_target integer, month_planned integer, month_target integer,
  month_start date
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_location public.locations;
  v_ws date := app.week_start(p_week_start);
  v_we date;
  v_ms date;
  v_me date;
begin
  select * into v_location from public.locations where id = p_location;
  perform app.require(v_location.id is not null and app.plan_visible(v_location.company_id, p_location));
  v_we := v_ws + 6;
  v_ms := date_trunc('month', v_ws + 3)::date;
  v_me := (v_ms + interval '1 month' - interval '1 day')::date;

  return query
  select e.id, e.first_name, e.last_name, e.location_id = p_location,
         t.kind, t.pensum_pct, t.min_hours_month, t.max_hours_month,
         app.planned_minutes(e.id, v_ws, v_we), app.target_minutes(e.id, v_ws, v_we),
         app.planned_minutes(e.id, v_ms, v_me), app.target_minutes(e.id, v_ms, v_me),
         v_ms
  from public.employees e
  cross join lateral app.term_at(e.id, v_we) t
  where e.company_id = v_location.company_id
    and (
      (e.location_id = p_location and e.active and e.entry_date <= v_we and (e.exit_date is null or e.exit_date >= v_ws))
      or exists (select 1 from public.shifts s where s.employee_id = e.id and s.location_id = p_location and s.day between v_ws and v_we)
    )
  order by e.location_id = p_location desc, e.last_name, e.first_name;
end $$;

-- Konfliktprüfung (E38, E42, E76, E81) ----------------------------------------------------------
-- Prüft eine geplante oder bestehende Schicht über alle Filialen. Liefert pro Regel eine Zeile:
-- severity block (nur Doppelbuchung), warning oder info. Details zu fremden Filialen bleiben
-- verborgen. Ohne Mitarbeiter (offene Schicht) gelten nur die Regeln zu Tag und Pause.
create function public.check_shift(
  p_location uuid, p_day date, p_starts time, p_ends time, p_break integer,
  p_employee uuid default null, p_shift uuid default null
) returns table (code text, severity text, detail jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_location public.locations;
  v_company public.companies;
  v_emp public.employees;
  v_term public.employment_terms;
  v_day record;
  v_from timestamp := p_day + p_starts;
  v_to timestamp := p_day + p_ends;
  v_work integer;
  v_required integer;
  v_open integer;
  v_close integer;
  v_other record;
  v_prev timestamp;
  v_next timestamp;
  v_gap numeric;
  v_run integer := 1;
  v_d date;
  v_week integer;
  v_target integer;
  v_month_start date := date_trunc('month', p_day)::date;
begin
  select * into v_location from public.locations where id = p_location;
  perform app.require(v_location.id is not null and app.plan_visible(v_location.company_id, p_location));
  if not app.valid_shift_time(p_starts, p_ends) then
    raise exception 'Ungültige Schichtzeit' using errcode = '22023', hint = 'shift_time';
  end if;
  select * into v_company from public.companies where id = v_location.company_id;
  v_work := app.minute_of(p_ends) - app.minute_of(p_starts) - coalesce(p_break, 0);

  -- Pause
  v_required := app.legal_break(v_work);
  if coalesce(p_break, 0) < v_required then
    code := 'break_short'; severity := 'warning'; detail := jsonb_build_object('required', v_required);
    return next;
  end if;

  -- Tag und Öffnungszeit
  select * into v_day from public.location_days(p_location, p_day, p_day);
  if not v_day.is_open then
    code := 'closed_day'; severity := 'warning'; detail := jsonb_build_object('label', v_day.label);
    return next;
  else
    select min(app.minute_of((s ->> 0)::time)), max(app.minute_of((s ->> 1)::time))
      into v_open, v_close from jsonb_array_elements(v_day.spans) s;
    v_open := v_open - v_location.lead_minutes;
    v_close := v_close + v_location.trail_minutes;
    if app.minute_of(p_starts) < v_open or app.minute_of(p_ends) > v_close then
      code := 'outside_hours'; severity := 'info';
      detail := jsonb_build_object(
        'from', to_char(make_interval(mins => greatest(v_open, 0)), 'HH24:MI'),
        'to', to_char(make_interval(mins => least(v_close, 1440)), 'HH24:MI'));
      return next;
    end if;
  end if;

  if p_employee is null then
    return;
  end if;
  select * into v_emp from public.employees where id = p_employee and company_id = v_location.company_id;
  if v_emp.id is null then
    raise exception 'Mitarbeiter nicht gefunden' using errcode = 'P0002', hint = 'employee_not_found';
  end if;

  -- Doppelbuchung (blockiert)
  select s.location_id, s.starts, s.ends into v_other
  from public.shifts s
  where s.employee_id = p_employee and s.id is distinct from p_shift
    and tsrange(s.day + s.starts, s.day + s.ends) && tsrange(v_from, v_to)
  order by s.day, s.starts limit 1;
  if found then
    code := 'double_booking'; severity := 'block';
    detail := case when v_other.location_id = p_location
      then jsonb_build_object('same_location', true, 'starts', to_char(v_other.starts, 'HH24:MI'), 'ends', to_char(v_other.ends, 'HH24:MI'))
      else jsonb_build_object('same_location', false) end;
    return next;
  end if;

  -- Anstellung
  if not v_emp.active or p_day < v_emp.entry_date or (v_emp.exit_date is not null and p_day > v_emp.exit_date) then
    code := 'employment'; severity := 'warning';
    detail := jsonb_build_object('reason', case
      when not v_emp.active then 'inactive'
      when p_day < v_emp.entry_date then 'before_entry'
      else 'after_exit' end);
    return next;
  end if;

  -- Ruhezeit zur vorherigen und nächsten Schicht an einem anderen Tag
  select max(s.day + s.ends) into v_prev from public.shifts s
    where s.employee_id = p_employee and s.id is distinct from p_shift
      and s.day between p_day - 2 and p_day - 1;
  select min(s.day + s.starts) into v_next from public.shifts s
    where s.employee_id = p_employee and s.id is distinct from p_shift
      and s.day between p_day + 1 and p_day + 2;
  v_gap := least(
    case when v_prev is not null then extract(epoch from v_from - v_prev) / 3600 end,
    case when v_next is not null then extract(epoch from v_next - v_to) / 3600 end);
  if v_gap is not null and v_gap < v_company.rest_hours then
    code := 'rest_short'; severity := 'warning';
    detail := jsonb_build_object('hours', round(v_gap, 1), 'required', v_company.rest_hours);
    return next;
  end if;

  -- Arbeitstage am Stück
  v_d := p_day - 1;
  while exists (select 1 from public.shifts s where s.employee_id = p_employee and s.id is distinct from p_shift and s.day = v_d)
        and v_run <= 60 loop
    v_run := v_run + 1; v_d := v_d - 1;
  end loop;
  v_d := p_day + 1;
  while exists (select 1 from public.shifts s where s.employee_id = p_employee and s.id is distinct from p_shift and s.day = v_d)
        and v_run <= 60 loop
    v_run := v_run + 1; v_d := v_d + 1;
  end loop;
  if v_run > v_company.max_consecutive_days then
    code := 'consecutive_days'; severity := 'warning';
    detail := jsonb_build_object('days', v_run, 'max', v_company.max_consecutive_days);
    return next;
  end if;

  -- Wöchentliche Höchstarbeitszeit
  v_week := app.planned_minutes(p_employee, app.week_start(p_day), app.week_start(p_day) + 6, p_shift) + v_work;
  if v_week > v_company.max_weekly_hours * 60 then
    code := 'weekly_max'; severity := 'warning';
    detail := jsonb_build_object('hours', round(v_week / 60.0, 1), 'max', v_company.max_weekly_hours);
    return next;
  end if;

  -- Stunden deutlich über Soll (Festanstellung, Woche) bzw. über Max. (Stundenlohn, Monat)
  v_term := app.term_at(p_employee, p_day);
  if v_term.kind = 'salaried' then
    v_target := app.target_minutes(p_employee, app.week_start(p_day), app.week_start(p_day) + 6);
    if v_target > 0 and v_week > v_target * (1 + v_company.hours_deviation_pct / 100.0) then
      code := 'hours_over'; severity := 'info';
      detail := jsonb_build_object('period', 'week', 'hours', round(v_week / 60.0, 1), 'target', round(v_target / 60.0, 1));
      return next;
    end if;
  elsif v_term.kind = 'hourly' and v_term.max_hours_month is not null then
    v_week := app.planned_minutes(p_employee, v_month_start, (v_month_start + interval '1 month' - interval '1 day')::date, p_shift) + v_work;
    if v_week > v_term.max_hours_month * 60 then
      code := 'hours_over'; severity := 'info';
      detail := jsonb_build_object('period', 'month', 'hours', round(v_week / 60.0, 1), 'target', v_term.max_hours_month);
      return next;
    end if;
  end if;
end $$;

-- Warnzeichen aller Schichten einer Woche (immer neu berechnet, E81)
create function public.week_conflicts(p_location uuid, p_week_start date)
returns table (shift_id uuid, code text, severity text, detail jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_location public.locations;
  v_shift public.shifts;
  v_ws date := app.week_start(p_week_start);
begin
  select * into v_location from public.locations where id = p_location;
  perform app.require(v_location.id is not null and app.plan_visible(v_location.company_id, p_location));
  for v_shift in
    select * from public.shifts s where s.location_id = p_location and s.day between v_ws and v_ws + 6
  loop
    return query
      select v_shift.id, c.code, c.severity, c.detail
      from public.check_shift(v_shift.location_id, v_shift.day, v_shift.starts, v_shift.ends,
                              v_shift.break_minutes, v_shift.employee_id, v_shift.id) c;
  end loop;
end $$;

-- Pausenvorschlag als RPC (gleiche Regel wie in der Oberfläche)
create function public.suggest_break(p_starts time, p_ends time) returns integer
language sql immutable set search_path = '' as $$
  select app.suggest_break(app.minute_of(p_ends) - app.minute_of(p_starts))
$$;

-- Änderungen (Rechte in der Datenbank geprüft) ------------------------------------------------------

-- Schicht speichern (p_id leer = neu). In Etappe 5 nur Mitarbeiter mit Hauptstandort in dieser
-- Filiale; Ausleihen folgt in Etappe 6. p_version schützt vor stillem Überschreiben.
create function public.save_shift(
  p_id uuid, p_location uuid, p_day date, p_starts time, p_ends time, p_break integer,
  p_employee uuid, p_template uuid, p_version integer
) returns public.shifts
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.shifts;
  v_row public.shifts;
begin
  perform app.require_plan_edit(p_location);
  if p_id is not null then
    select * into v_old from public.shifts where id = p_id;
    if v_old.id is null or v_old.location_id <> p_location then
      raise exception 'Schicht nicht gefunden' using errcode = 'P0002', hint = 'not_found';
    end if;
    if p_version is not null and p_version <> v_old.version then
      raise exception 'Die Schicht wurde inzwischen geändert' using errcode = 'P0001', hint = 'stale';
    end if;
  end if;
  if p_day is null or p_day < app.today() - 366 or p_day > app.today() + 731 then
    raise exception 'Datum ausserhalb des Planungszeitraums' using errcode = '22023', hint = 'day_range';
  end if;
  if not app.valid_shift_time(p_starts, p_ends) then
    raise exception 'Ungültige Schichtzeit' using errcode = '22023', hint = 'shift_time';
  end if;
  if p_break is null or p_break < 0 or p_break > 180 or p_break >= app.minute_of(p_ends) - app.minute_of(p_starts) then
    raise exception 'Ungültige Pause' using errcode = '22023', hint = 'break_invalid';
  end if;
  if p_employee is not null and not exists (
    select 1 from public.employees e
    where e.id = p_employee and e.company_id = app.current_company_id() and e.location_id = p_location
  ) then
    raise exception 'Mitarbeiter ist hier nicht planbar' using errcode = 'P0001', hint = 'employee_not_planable';
  end if;
  if p_template is not null and not exists (
    select 1 from public.shift_templates t
    where t.id = p_template and t.company_id = app.current_company_id()
      and (t.location_id is null or t.location_id = p_location)
  ) then
    raise exception 'Vorlage nicht gefunden' using errcode = 'P0001', hint = 'template_invalid';
  end if;

  if p_id is null then
    insert into public.shifts (location_id, day, starts, ends, break_minutes, employee_id, template_id, created_by, updated_by)
    values (p_location, p_day, p_starts, p_ends, p_break, p_employee, p_template, auth.uid(), auth.uid())
    returning * into v_row;
  else
    update public.shifts
      set day = p_day, starts = p_starts, ends = p_ends, break_minutes = p_break,
          employee_id = p_employee, template_id = p_template, updated_by = auth.uid()
      where id = p_id
      returning * into v_row;
  end if;
  return v_row;
exception when exclusion_violation then
  raise exception 'Die Person ist zu dieser Zeit bereits eingeplant' using errcode = 'P0001', hint = 'double_booking';
end $$;

create function public.delete_shift(p_id uuid, p_version integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.shifts;
begin
  select * into v_old from public.shifts where id = p_id;
  if v_old.id is null then
    raise exception 'Schicht nicht gefunden' using errcode = 'P0002', hint = 'not_found';
  end if;
  perform app.require_plan_edit(v_old.location_id);
  if p_version is not null and p_version <> v_old.version then
    raise exception 'Die Schicht wurde inzwischen geändert' using errcode = 'P0001', hint = 'stale';
  end if;
  delete from public.shifts where id = p_id;
end $$;

-- Vorlage speichern: Unternehmensvorlage nur Company Admin, Filialvorlage wer dort plant (E79)
create function public.save_shift_template(
  p_id uuid, p_location uuid, p_name text, p_starts time, p_ends time, p_break integer, p_active boolean
) returns public.shift_templates
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.shift_templates;
  v_location uuid := p_location;
  v_row public.shift_templates;
begin
  if p_id is not null then
    select * into v_old from public.shift_templates where id = p_id and company_id = app.current_company_id();
    if v_old.id is null then
      raise exception 'Vorlage nicht gefunden' using errcode = 'P0002', hint = 'not_found';
    end if;
    v_location := v_old.location_id;
  end if;
  if v_location is null then
    perform app.require(app.current_company_id() is not null and app.is_company_admin());
  else
    perform app.require_plan_edit(v_location);
  end if;
  if not app.valid_shift_time(p_starts, p_ends) then
    raise exception 'Ungültige Schichtzeit' using errcode = '22023', hint = 'shift_time';
  end if;
  if p_break is null or p_break < 0 or p_break > 180 or p_break >= app.minute_of(p_ends) - app.minute_of(p_starts) then
    raise exception 'Ungültige Pause' using errcode = '22023', hint = 'break_invalid';
  end if;

  if p_id is null then
    insert into public.shift_templates (company_id, location_id, name, starts, ends, break_minutes, active, sort)
    values (app.current_company_id(), v_location, trim(p_name), p_starts, p_ends, p_break, coalesce(p_active, true),
            app.minute_of(p_starts))
    returning * into v_row;
  else
    update public.shift_templates
      set name = trim(p_name), starts = p_starts, ends = p_ends, break_minutes = p_break,
          active = coalesce(p_active, true), sort = app.minute_of(p_starts)
      where id = p_id
      returning * into v_row;
  end if;
  return v_row;
exception when unique_violation then
  raise exception 'Eine aktive Vorlage mit diesem Namen gibt es schon' using errcode = 'P0001', hint = 'template_name_taken';
end $$;

-- Planungsregeln (nur Company Admin, E77)
create function public.set_planning_rules(
  p_rest_hours numeric, p_max_consecutive_days integer, p_max_weekly_hours numeric, p_hours_deviation_pct integer
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require(app.current_company_id() is not null and app.is_company_admin());
  update public.companies
    set rest_hours = p_rest_hours, max_consecutive_days = p_max_consecutive_days,
        max_weekly_hours = p_max_weekly_hours, hours_deviation_pct = p_hours_deviation_pct
    where id = app.current_company_id();
end $$;

-- Ausführungsrechte ---------------------------------------------------------------------------------
revoke all on function app.valid_shift_time(time, time), app.minute_of(time), app.legal_break(integer),
  app.suggest_break(integer), app.week_start(date), app.plan_visible(uuid, uuid), app.plans_somewhere(uuid),
  app.require_plan_edit(uuid), app.planned_minutes(uuid, date, date, uuid), app.target_minutes(uuid, date, date),
  app.term_at(uuid, date) from public;
grant execute on function app.valid_shift_time(time, time), app.minute_of(time), app.legal_break(integer),
  app.suggest_break(integer), app.week_start(date), app.plan_visible(uuid, uuid), app.plans_somewhere(uuid)
  to authenticated, service_role;
grant execute on function app.require_plan_edit(uuid), app.planned_minutes(uuid, date, date, uuid),
  app.target_minutes(uuid, date, date), app.term_at(uuid, date) to service_role;

revoke all on function public.plan_hours(uuid, date), public.check_shift(uuid, date, time, time, integer, uuid, uuid),
  public.week_conflicts(uuid, date), public.suggest_break(time, time),
  public.save_shift(uuid, uuid, date, time, time, integer, uuid, uuid, integer), public.delete_shift(uuid, integer),
  public.save_shift_template(uuid, uuid, text, time, time, integer, boolean),
  public.set_planning_rules(numeric, integer, numeric, integer) from public, anon;
grant execute on function public.plan_hours(uuid, date), public.check_shift(uuid, date, time, time, integer, uuid, uuid),
  public.week_conflicts(uuid, date), public.suggest_break(time, time),
  public.save_shift(uuid, uuid, date, time, time, integer, uuid, uuid, integer), public.delete_shift(uuid, integer),
  public.save_shift_template(uuid, uuid, text, time, time, integer, boolean),
  public.set_planning_rules(numeric, integer, numeric, integer) to authenticated;
