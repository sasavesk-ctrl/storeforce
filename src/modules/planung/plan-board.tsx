"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { coverage, formatHours, fromMinutes, hourlyTone, hoursTone, toMinutes, withinSpans, type HoursTone } from "./plan";
import { ShiftCard } from "./shift-card";
import { ShiftDialog, type DialogTarget } from "./shift-dialog";
import type { PlanDay, PlanRow, PlanShift, PlanTemplate } from "./types";

type BoardProps = {
  locationId: string;
  days: PlanDay[];
  rows: PlanRow[];
  shifts: PlanShift[];
  templates: PlanTemplate[];
  canEdit: boolean;
  deviationPct: number;
  /** Tag der Tagesansicht, sonst Wochenansicht */
  focusDay: string | null;
  leadMinutes: number;
  trailMinutes: number;
};

const dateShort = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}.`;

/** Wochenplan und Tagesansicht mit dem Schicht-Dialog (Block 6). */
export function PlanBoard(props: BoardProps) {
  const [target, setTarget] = useState<DialogTarget | null>(null);
  const open = (shift: PlanShift) => setTarget({ shift });
  const add = props.canEdit ? (day: string, employeeId: string | null) => setTarget({ day, employeeId }) : null;

  return (
    <>
      {props.focusDay ? (
        <DayView {...props} day={props.focusDay} onOpen={open} onAdd={add} />
      ) : (
        <>
          <WeekGrid {...props} onOpen={open} onAdd={add} />
          <WeekList {...props} onOpen={open} onAdd={add} />
        </>
      )}
      <ShiftDialog
        target={target}
        onClose={() => setTarget(null)}
        locationId={props.locationId}
        rows={props.rows}
        templates={props.templates}
        canEdit={props.canEdit}
      />
    </>
  );
}

type Handlers = { onOpen: (shift: PlanShift) => void; onAdd: ((day: string, employeeId: string | null) => void) | null };

// Stunden je Zeile ----------------------------------------------------------------------------------

/** Hervorgehoben wird nur „über Soll bzw. Max.“ (Designsystem WeekPlan); unter Soll ist beim Planen normal. */
const toneClass: Record<HoursTone, string> = {
  over: "font-semibold text-warning",
  under: "text-ink",
  ok: "text-ink",
  none: "text-ink",
};

function RowHours({ row, deviationPct }: { row: PlanRow; deviationPct: number }) {
  const t = useTranslations("planning");
  if (row.kind === "hourly") {
    const tone = hourlyTone(row.monthPlanned, row.minHoursMonth, row.maxHoursMonth);
    return (
      <div className="grid text-xs tabular-nums" data-testid="row-hours" data-tone={tone}>
        <span className="text-ink">{t("hoursWeekHourly", { planned: formatHours(row.weekPlanned) })}</span>
        <span className={tone === "over" ? toneClass.over : "text-ink-muted"}>
          {[
            t("hoursMonthHourlyPlanned", { month: row.monthLabel, planned: formatHours(row.monthPlanned) }),
            row.minHoursMonth !== null ? t("hoursMin", { hours: row.minHoursMonth }) : null,
            row.maxHoursMonth !== null ? t("hoursMax", { hours: row.maxHoursMonth }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          {tone === "over" ? <span className="sr-only"> ({t("hoursOver")})</span> : null}
        </span>
      </div>
    );
  }
  const week = hoursTone(row.weekPlanned, row.weekTarget, deviationPct);
  const month = hoursTone(row.monthPlanned, row.monthTarget, deviationPct);
  return (
    <div className="grid text-xs tabular-nums" data-testid="row-hours" data-tone={week}>
      <span className={toneClass[week]}>
        {t("hoursWeek", { planned: formatHours(row.weekPlanned), target: formatHours(row.weekTarget) })}
        {week === "over" ? <span className="sr-only"> ({t("hoursOver")})</span> : null}
      </span>
      <span className={month === "over" ? toneClass.over : "text-ink-muted"}>
        {t("hoursMonth", { month: row.monthLabel, planned: formatHours(row.monthPlanned), target: formatHours(row.monthTarget) })}
      </span>
    </div>
  );
}

function DayHead({ d }: { d: PlanDay }) {
  const t = useTranslations("planning");
  return (
    <div className="grid gap-0.5 text-left">
      <span className="text-xs font-semibold text-ink">
        {d.weekdayShort} {dateShort(d.day)}
      </span>
      <span className="text-[11px] leading-tight text-ink-muted tabular-nums">
        {d.isOpen ? d.spans.map(([a, b]) => `${a}–${b}`).join(", ") : d.source === "none" ? t("noHours") : t("closed")}
      </span>
      {d.label ? <span className={cn("text-[11px] leading-tight", d.isOpen ? "text-brand-strong" : "text-warning")}>{d.label}</span> : null}
    </div>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-7 w-full items-center justify-center rounded-sm text-ink-subtle opacity-0 transition-opacity group-hover:opacity-100 hover:bg-surface-sunken hover:text-ink focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      data-testid="add-shift"
    >
      <Plus className="size-4" />
    </button>
  );
}

// Wochenplan (Tablet und Desktop) -------------------------------------------------------------------

function WeekGrid({ days, rows, shifts, canEdit, deviationPct, onOpen, onAdd }: BoardProps & Handlers) {
  const t = useTranslations("planning");
  const own = rows.filter((r) => r.home);
  const borrowed = rows.filter((r) => !r.home);
  const openShifts = shifts.filter((s) => s.employeeId === null);
  const byCell = new Map<string, PlanShift[]>();
  for (const s of shifts) {
    const key = `${s.employeeId ?? "open"}|${s.day}`;
    byCell.set(key, [...(byCell.get(key) ?? []), s]);
  }

  const cell = (employeeId: string | null, name: string, d: PlanDay) => {
    const list = byCell.get(`${employeeId ?? "open"}|${d.day}`) ?? [];
    return (
      <td
        key={d.day}
        className={cn("group border-l border-line p-1 align-top", !d.isOpen && "bg-surface-sunken")}
        data-day={d.day}
      >
        <div className="grid gap-1">
          {list.map((s) => (
            <ShiftCard key={s.id} shift={s} onOpen={onOpen} />
          ))}
          {onAdd && canEdit ? (
            <AddButton
              label={employeeId ? t("addShiftFor", { name, day: `${d.weekdayShort} ${dateShort(d.day)}` }) : t("addOpenShift", { day: `${d.weekdayShort} ${dateShort(d.day)}` })}
              onClick={() => onAdd(d.day, employeeId)}
            />
          ) : null}
        </div>
      </td>
    );
  };

  const section = (label: string) => (
    <tr className="bg-surface-sunken/70">
      <th colSpan={8} scope="colgroup" className="sticky left-0 px-3 py-1.5 text-left text-xs font-semibold text-ink-muted">
        {label}
      </th>
    </tr>
  );

  const personRow = (r: PlanRow) => (
    <tr key={r.employeeId} className="border-t border-line" data-testid="plan-row" data-employee={r.employeeId}>
      <th scope="row" className="sticky left-0 z-10 w-56 border-r border-line bg-surface-raised px-3 py-2 text-left align-top font-normal">
        <span className="block truncate text-sm font-medium text-ink">{r.name}</span>
        <span className="mb-1 block text-xs text-ink-muted">{r.kind === "hourly" ? t("hourly") : r.pensumPct ? t("pensum", { pct: r.pensumPct }) : ""}</span>
        <RowHours row={r} deviationPct={deviationPct} />
      </th>
      {days.map((d) => cell(r.employeeId, r.name, d))}
    </tr>
  );

  return (
    <div className="hidden overflow-x-auto rounded-lg border border-line bg-surface-raised shadow-raised md:block" data-testid="week-plan">
      <table className="w-full min-w-[960px] table-fixed border-collapse text-sm">
        <colgroup>
          <col className="w-56" />
          {days.map((d) => (
            <col key={d.day} />
          ))}
        </colgroup>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="sticky left-0 z-10 border-r border-line bg-surface-raised px-3 py-2 text-left text-xs font-medium text-ink-muted">
              {t("columns.employee")}
            </th>
            {days.map((d) => (
              <th key={d.day} scope="col" className={cn("border-l border-line px-2 py-2 align-top font-normal", !d.isOpen && "bg-surface-sunken")}>
                <DayHead d={d} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {section(t("sections.own"))}
          {own.length ? (
            own.map(personRow)
          ) : (
            <tr>
              <td colSpan={8} className="px-3 py-3 text-sm text-ink-muted">
                {t("noEmployees")}
              </td>
            </tr>
          )}
          {borrowed.length ? (
            <>
              {section(t("sections.borrowed"))}
              {borrowed.map(personRow)}
            </>
          ) : null}
          {section(t("sections.open"))}
          <tr className="border-t border-line" data-testid="open-row">
            <th scope="row" className="sticky left-0 z-10 border-r border-line bg-surface-raised px-3 py-2 text-left align-top text-sm font-medium text-ink">
              {t("sections.open")}
              <span className="block text-xs font-normal text-ink-muted tabular-nums">{openShifts.length}</span>
            </th>
            {days.map((d) => cell(null, "", d))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

// Wochenplan als Tagesliste (Smartphone) ---------------------------------------------------------------

function WeekList({ days, rows, shifts, canEdit, onOpen, onAdd }: BoardProps & Handlers) {
  const t = useTranslations("planning");
  const names = new Map(rows.map((r) => [r.employeeId, r.name]));
  return (
    <div className="grid gap-3 md:hidden" data-testid="week-list">
      {days.map((d) => {
        const list = shifts.filter((s) => s.day === d.day).sort((a, b) => a.starts.localeCompare(b.starts));
        return (
          <section key={d.day} className={cn("rounded-lg border border-line p-3 shadow-raised", d.isOpen ? "bg-surface-raised" : "bg-surface-sunken")} data-day={d.day}>
            <div className="mb-2 flex items-start justify-between gap-2">
              <DayHead d={d} />
              {onAdd && canEdit ? (
                <button
                  type="button"
                  onClick={() => onAdd(d.day, null)}
                  className="flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-medium text-brand hover:bg-brand-soft"
                >
                  <Plus className="size-4" />
                  {t("addShift")}
                </button>
              ) : null}
            </div>
            {list.length ? (
              <div className="grid gap-1.5">
                {list.map((s) => (
                  <ShiftCard key={s.id} shift={s} onOpen={onOpen} employeeName={s.employeeId ? names.get(s.employeeId) ?? "–" : undefined} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">{t("noShifts")}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

// Tagesansicht: Zeitstrahl über die Öffnungszeit ------------------------------------------------------

function DayView({ days, day, rows, shifts, canEdit, leadMinutes, trailMinutes, onOpen, onAdd }: BoardProps & Handlers & { day: string }) {
  const t = useTranslations("planning");
  const d = days.find((x) => x.day === day)!;
  const list = shifts.filter((s) => s.day === day).sort((a, b) => a.starts.localeCompare(b.starts) || a.ends.localeCompare(b.ends));
  const names = new Map(rows.map((r) => [r.employeeId, r.name]));

  // Zeitraum: Öffnungszeit ± Vor-/Nachlauf, erweitert um alle Schichten, auf volle Stunden
  const openFrom = d.isOpen ? Math.min(...d.spans.map(([a]) => toMinutes(a))) - leadMinutes : 8 * 60;
  const openTo = d.isOpen ? Math.max(...d.spans.map(([, b]) => toMinutes(b))) + trailMinutes : 18 * 60;
  const from = Math.max(0, Math.floor(Math.min(openFrom, ...list.map((s) => toMinutes(s.starts))) / 60) * 60);
  const to = Math.min(1440, Math.ceil(Math.max(openTo, ...list.map((s) => toMinutes(s.ends))) / 60) * 60);
  const total = to - from;
  const pct = (m: number) => `${((m - from) / total) * 100}%`;
  const hours = Array.from({ length: total / 60 + 1 }, (_, i) => from + i * 60);

  const slots = coverage(
    list.filter((s) => s.employeeId),
    from,
    to,
  ).map((s) => ({ ...s, inOpen: d.isOpen && withinSpans(s.start, d.spans) }));
  const gaps = slots.filter((s) => s.inOpen && s.count === 0).length;

  return (
    <div className="grid gap-4" data-testid="day-view">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">{t("day.title", { weekday: d.weekdayLong, date: `${dateShort(d.day)}${d.day.slice(0, 4)}` })}</h2>
          <p className="text-sm text-ink-muted tabular-nums">
            {d.isOpen ? d.spans.map(([a, b]) => `${a}–${b}`).join(", ") : t("closed")}
            {d.label ? ` · ${d.label}` : ""}
          </p>
        </div>
        {onAdd && canEdit ? (
          <button
            type="button"
            onClick={() => onAdd(day, null)}
            className="flex min-h-10 items-center gap-1 rounded-md border border-line bg-surface-raised px-3 text-sm font-medium text-ink hover:bg-surface-sunken"
          >
            <Plus className="size-4" />
            {t("addShift")}
          </button>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-lg border border-line bg-surface-raised p-4 shadow-raised">
        <div className="min-w-[640px]">
          {/* Stundenraster */}
          <div className="relative ml-40 h-5 text-[11px] text-ink-muted tabular-nums">
            {hours.map((h) => (
              <span key={h} className="absolute -translate-x-1/2" style={{ left: pct(h) }}>
                {fromMinutes(h).slice(0, 2)}
              </span>
            ))}
          </div>

          {/* Anwesende pro halbe Stunde */}
          <div className="flex items-center gap-0" data-testid="coverage">
            <div className="w-40 shrink-0 pr-3 text-xs font-medium text-ink">
              {t("day.coverage")}
              <span className="block font-normal text-ink-muted">{t("day.gaps", { count: gaps })}</span>
            </div>
            <div className="relative flex h-9 flex-1 overflow-hidden rounded-sm border border-line">
              {slots.map((s) => (
                <div
                  key={s.start}
                  className={cn(
                    "flex flex-1 items-center justify-center border-r border-line text-[11px] tabular-nums last:border-r-0",
                    s.inOpen && s.count === 0 ? "bg-warning-soft font-semibold text-warning" : s.inOpen ? "bg-brand-soft text-brand-strong" : "bg-surface-sunken text-ink-muted",
                  )}
                  title={`${fromMinutes(s.start)}: ${t("day.persons", { count: s.count })}${s.inOpen && s.count === 0 ? ` · ${t("day.gap")}` : ""}`}
                  data-testid="coverage-slot"
                  data-count={s.count}
                  data-gap={s.inOpen && s.count === 0 ? "true" : undefined}
                >
                  {s.inOpen && s.count === 0 ? "!" : s.count || ""}
                </div>
              ))}
            </div>
          </div>
          <p className="mt-1 ml-40 text-xs text-ink-muted">{t("day.coverageHint")}</p>

          {/* Schichten als Balken */}
          <div className="mt-4 grid gap-1.5">
            {list.length === 0 ? <p className="text-sm text-ink-muted">{t("day.empty")}</p> : null}
            {list.map((s) => (
              <div key={s.id} className="flex items-center" data-testid="day-bar">
                <div className="w-40 shrink-0 truncate pr-3 text-sm text-ink">{s.employeeId ? names.get(s.employeeId) ?? "–" : t("open")}</div>
                <div className="relative h-11 flex-1 rounded-sm bg-surface">
                  {d.isOpen
                    ? d.spans.map(([a, b]) => (
                        <div key={a} className="absolute inset-y-0 bg-surface-sunken/60" style={{ left: pct(toMinutes(a)), width: `${((toMinutes(b) - toMinutes(a)) / total) * 100}%` }} />
                      ))
                    : null}
                  <div className="absolute inset-y-0" style={{ left: pct(toMinutes(s.starts)), width: `${((toMinutes(s.ends) - toMinutes(s.starts)) / total) * 100}%` }}>
                    <ShiftCard shift={s} onOpen={onOpen} compact />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
