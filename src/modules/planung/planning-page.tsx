import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight, LayoutTemplate } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { requireModule } from "@/lib/auth/session";
import { can, isWithin } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { isValidDay } from "@/lib/zurich-time";
import { loadNodes, todayZurich } from "@/modules/mitarbeiter/queries";
import { scopeOptions, selectedScope } from "@/modules/scope/scope";
import { dayNamesFrom, loadLocationDays } from "@/modules/standorte/queries";
import { isoWeekday } from "@/modules/standorte/hours";
import { addDays } from "@/lib/zurich-time";
import { LocationPicker } from "./location-picker";
import { hhmm, isoWeek, mondayOf, parseWeekParam, toConflict, weekParam, type Conflict } from "./plan";
import { PlanBoard } from "./plan-board";
import type { PlanDay, PlanRow, PlanShift, PlanTemplate } from "./types";

type Search = { filiale?: string; woche?: string; tag?: string };

const dateShort = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}.`;

/** Filialen, die ich planen (oder im Support lesen) darf, sortiert nach Kürzel */
async function plannableLocations(db: Awaited<ReturnType<typeof createClient>>, companyId: string, assignments: Parameters<typeof can>[0], support: boolean) {
  const nodes = await loadNodes(db, companyId);
  return [...nodes.values()]
    .filter((n) => n.kind === "location" && n.active && (support || can(assignments, "plan.view", n.path)))
    .sort((a, b) => a.label.localeCompare(b.label, "de-CH"));
}

/** Einsatzplanung (Block 6, Etappe 5): Wochenplan und Tagesansicht einer Filiale. */
export async function PlanningPage({ searchParams }: { searchParams: Promise<Search> }) {
  const ctx = await requireModule("plan.view");
  const t = await getTranslations();
  const params = await searchParams;
  const db = await createClient();
  const today = todayZurich();

  const locations = await plannableLocations(db, ctx.companyId, ctx.assignments, ctx.readOnly);
  if (locations.length === 0) {
    return (
      <>
        <PageHeader title={t("nav.planning")} description={t("planning.description")} />
        <p className="rounded-lg border border-line bg-surface-raised p-6 text-sm text-ink-muted">{t("planning.noLocations")}</p>
      </>
    );
  }

  // Filiale: aus der Adresse, sonst im gewählten Bereich, sonst die erste
  const scope = selectedScope(scopeOptions(ctx.assignments), ctx.user.scopeNodeId);
  const location =
    locations.find((l) => l.id === params.filiale) ??
    (scope ? locations.find((l) => l.id === scope.nodeId || isWithin(l.path, scope.path)) : undefined) ??
    locations[0];
  const weekStart = parseWeekParam(params.woche) ?? mondayOf(today);
  const weekEnd = addDays(weekStart, 6);
  const focusDay = params.tag && isValidDay(params.tag) && params.tag >= weekStart && params.tag <= weekEnd ? params.tag : null;
  const canEdit = !ctx.readOnly && can(ctx.assignments, "plan.edit", location.path);

  const [{ data: loc }, { data: shiftRows }, { data: hours }, { data: conflictRows }, locationDays, { data: templateRows }, { data: week }, { data: company }] =
    await Promise.all([
      db.from("locations").select("id, name, short_code, lead_minutes, trail_minutes").eq("id", location.id).single(),
      db
        .from("shifts")
        .select("id, day, starts, ends, break_minutes, employee_id, template_id, version, shift_templates(name)")
        .eq("location_id", location.id)
        .gte("day", weekStart)
        .lte("day", weekEnd)
        .order("starts"),
      db.rpc("plan_hours", { p_location: location.id, p_week_start: weekStart }),
      db.rpc("week_conflicts", { p_location: location.id, p_week_start: weekStart }),
      loadLocationDays(db, location.id, weekStart, weekEnd),
      db
        .from("shift_templates")
        .select("id, location_id, name, starts, ends, break_minutes")
        .eq("active", true)
        .or(`location_id.is.null,location_id.eq.${location.id}`)
        .order("sort"),
      db.from("plan_weeks").select("status").eq("location_id", location.id).eq("week_start", weekStart).maybeSingle(),
      db.from("companies").select("hours_deviation_pct").eq("id", ctx.companyId).single(),
    ]);

  const conflicts = new Map<string, Conflict[]>();
  for (const c of conflictRows ?? []) conflicts.set(c.shift_id, [...(conflicts.get(c.shift_id) ?? []), toConflict(c)]);

  const shifts: PlanShift[] = (shiftRows ?? []).map((s) => ({
    id: s.id,
    day: s.day,
    starts: hhmm(s.starts),
    ends: hhmm(s.ends),
    breakMinutes: s.break_minutes,
    employeeId: s.employee_id,
    templateId: s.template_id,
    templateName: s.shift_templates?.name ?? null,
    version: s.version,
    conflicts: conflicts.get(s.id) ?? [],
  }));

  const monthName = (iso: string) => new Intl.DateTimeFormat("de-CH", { month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  const rows: PlanRow[] = (hours ?? []).map((h) => ({
    employeeId: h.employee_id,
    name: `${h.first_name} ${h.last_name}`,
    home: h.home,
    kind: h.kind ?? null,
    pensumPct: h.pensum_pct === null ? null : Number(h.pensum_pct),
    minHoursMonth: h.min_hours_month === null ? null : Number(h.min_hours_month),
    maxHoursMonth: h.max_hours_month === null ? null : Number(h.max_hours_month),
    weekPlanned: h.week_planned,
    weekTarget: h.week_target,
    monthPlanned: h.month_planned,
    monthTarget: h.month_target,
    monthLabel: monthName(h.month_start),
  }));

  const shortNames = dayNamesFrom(t);
  const longNames = dayNamesFrom(t, "long");
  const days: PlanDay[] = locationDays.map((d) => ({
    day: d.day,
    weekdayShort: shortNames[isoWeekday(d.day)],
    weekdayLong: longNames[isoWeekday(d.day)],
    isOpen: d.isOpen,
    spans: d.spans,
    label: d.label,
    source: d.source,
  }));

  const templates: PlanTemplate[] = (templateRows ?? []).map((x) => ({
    id: x.id,
    name: x.name,
    starts: hhmm(x.starts),
    ends: hhmm(x.ends),
    breakMinutes: x.break_minutes,
    scope: x.location_id ? "location" : "company",
  }));

  const all = shifts.flatMap((s) => s.conflicts);
  const warningCount = all.filter((c) => c.severity !== "info").length;
  const infoCount = all.length - warningCount;
  const status = (week?.status ?? "draft") as "draft" | "published" | "changed";
  const { week: weekNo } = isoWeek(weekStart);

  const href = (q: Record<string, string | undefined>) => ({
    pathname: "/planung",
    query: Object.fromEntries(Object.entries({ filiale: location.id, woche: weekParam(weekStart), ...q }).filter(([, v]) => v)),
  });

  return (
    <>
      <PageHeader
        title={t("nav.planning")}
        description={t("planning.description")}
        actions={
          canEdit ? (
            <Button variant="outline" size="lg" nativeButton={false} render={<Link href={{ pathname: "/planung/vorlagen", query: { filiale: location.id } }} />}>
              <LayoutTemplate />
              {t("planning.manageTemplates")}
            </Button>
          ) : null
        }
      />

      <div className="mb-4 grid gap-3 lg:flex lg:flex-wrap lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <LocationPicker
            locations={locations.map((l) => ({ id: l.id, label: l.label }))}
            value={location.id}
            week={weekParam(weekStart)}
            day={focusDay}
          />
          <nav className="flex items-center gap-1" aria-label={t("planning.week", { week: weekNo, from: dateShort(weekStart), to: dateShort(weekEnd) })}>
            <Button variant="outline" size="lg" nativeButton={false} aria-label={t("planning.previousWeek")} render={<Link href={href({ woche: weekParam(addDays(weekStart, -7)) })} />}>
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="lg" nativeButton={false} render={<Link href={href({ woche: weekParam(today) })} />}>
              {t("planning.thisWeek")}
            </Button>
            <Button variant="outline" size="lg" nativeButton={false} aria-label={t("planning.nextWeek")} render={<Link href={href({ woche: weekParam(addDays(weekStart, 7)) })} />}>
              <ChevronRight />
            </Button>
            <span className="ml-2 text-sm font-semibold text-ink tabular-nums" data-testid="plan-week">
              {t("planning.week", { week: weekNo, from: dateShort(weekStart), to: `${dateShort(weekEnd)}${weekEnd.slice(0, 4)}` })}
            </span>
          </nav>
        </div>
        <div className="flex flex-wrap items-center gap-2" data-testid="plan-status">
          <StatusBadge tone={status === "draft" ? "neutral" : status === "published" ? "success" : "warning"}>{t(`planning.status.${status}`)}</StatusBadge>
          <StatusBadge tone={warningCount ? "warning" : "success"}>{t("planning.warnings", { count: warningCount })}</StatusBadge>
          {infoCount ? <StatusBadge tone="neutral">{t("planning.hints", { count: infoCount })}</StatusBadge> : null}
          {ctx.readOnly || !canEdit ? <StatusBadge tone="neutral">{t("planning.readOnly")}</StatusBadge> : null}
        </div>
      </div>

      <nav className="mb-4 flex gap-1 overflow-x-auto pb-1" aria-label={t("planning.daysNav")}>
        <Link
          href={href({})}
          aria-current={focusDay ? undefined : "page"}
          className="shrink-0 rounded-md px-3 py-1.5 text-sm font-medium text-ink-muted hover:bg-surface-sunken aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand-strong"
        >
          {t("planning.weekView")}
        </Link>
        {days.map((d) => (
          <Link
            key={d.day}
            href={href({ tag: d.day })}
            aria-current={focusDay === d.day ? "page" : undefined}
            className="shrink-0 rounded-md px-3 py-1.5 text-sm text-ink-muted tabular-nums hover:bg-surface-sunken aria-[current=page]:bg-brand-soft aria-[current=page]:font-medium aria-[current=page]:text-brand-strong"
          >
            {d.weekdayShort} {dateShort(d.day)}
          </Link>
        ))}
      </nav>

      <p className="mb-3 text-xs text-ink-muted">{t("planning.draftHint")}</p>

      <PlanBoard
        locationId={location.id}
        days={days}
        rows={rows}
        shifts={shifts}
        templates={templates}
        canEdit={canEdit}
        deviationPct={company?.hours_deviation_pct ?? 10}
        focusDay={focusDay}
        leadMinutes={loc?.lead_minutes ?? 30}
        trailMinutes={loc?.trail_minutes ?? 30}
      />
    </>
  );
}
