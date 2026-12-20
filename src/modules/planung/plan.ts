/*
 * Planung (Block 6, Etappe 5): reine Hilfsfunktionen für Wochenplan, Tagesansicht und Dialog.
 * Die Datenbank prüft dieselben Regeln verbindlich (app.valid_shift_time, app.legal_break,
 * public.check_shift). Schichten enden spätestens um 24:00 am selben Tag (E78).
 */

import { addDays, weekday } from "@/lib/zurich-time";

/** "08:00" … "23:55" als Beginn, zusätzlich "24:00" als Ende */
const START = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const END = /^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$/;

export type ShiftTimeError = "shift_time" | "shift_order" | "shift_grid" | "break_invalid";

/** "08:30" → 510; "24:00" → 1440 */
export function toMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** 510 → "08:30"; 1440 → "24:00" */
export function fromMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Zeit aus der Datenbank ("08:00:00") auf "08:00" kürzen */
export const hhmm = (time: string) => time.slice(0, 5);

/** Prüft Beginn, Ende und Pause einer Schicht; null = in Ordnung */
export function validateShiftTimes(starts: string, ends: string, breakMinutes: number): ShiftTimeError | null {
  if (!START.test(starts) || !END.test(ends)) return "shift_time";
  const from = toMinutes(starts);
  const to = toMinutes(ends);
  if (from >= to) return "shift_order";
  if (from % 5 !== 0 || to % 5 !== 0) return "shift_grid";
  if (!Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes > 180 || breakMinutes >= to - from) return "break_invalid";
  return null;
}

/** Pause nach Arbeitsgesetz, bezogen auf die Arbeitszeit ohne Pause (E34) */
export function legalBreak(workMinutes: number) {
  if (workMinutes > 540) return 60;
  if (workMinutes > 420) return 30;
  if (workMinutes > 330) return 15;
  return 0;
}

/** Vorschlag: kleinste übliche Pause, die für die verbleibende Arbeitszeit reicht (wie app.suggest_break) */
export function suggestBreak(spanMinutes: number) {
  return [0, 15, 30, 60].find((b) => b < spanMinutes && b >= legalBreak(spanMinutes - b)) ?? 0;
}

/** Arbeitszeit ohne Pause in Minuten */
export function workMinutes(starts: string, ends: string, breakMinutes: number) {
  return toMinutes(ends) - toMinutes(starts) - breakMinutes;
}

// Kalenderwochen (ISO 8601) ------------------------------------------------------------------

/** Montag der Woche, die den Tag enthält */
export function mondayOf(day: string) {
  return addDays(day, 1 - weekday(day));
}

/** ISO-Woche eines Tages: Jahr und Nummer (das Jahr ist das des Donnerstags) */
export function isoWeek(day: string) {
  const thursday = addDays(mondayOf(day), 3);
  const year = Number(thursday.slice(0, 4));
  const firstThursday = addDays(mondayOf(`${year}-01-04`), 3);
  const week = Math.round((Date.parse(thursday) - Date.parse(firstThursday)) / (7 * 86_400_000)) + 1;
  return { year, week };
}

/** "2026-W52" für die Adresse */
export function weekParam(day: string) {
  const { year, week } = isoWeek(day);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** "2026-W52" → Montag "2026-12-21"; ungültig → null */
export function parseWeekParam(value: string | undefined | null) {
  const m = /^(\d{4})-W(\d{2})$/.exec(value ?? "");
  if (!m) return null;
  const year = Number(m[1]);
  const week = Number(m[2]);
  if (week < 1 || week > 53) return null;
  const monday = addDays(mondayOf(`${year}-01-04`), (week - 1) * 7);
  return isoWeek(monday).year === year ? monday : null;
}

/** Die sieben Tage einer Woche ab Montag */
export function weekDays(monday: string) {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

// Stunden --------------------------------------------------------------------------------------

/** 1890 → "31,5"; 2520 → "42" (Schweizer Schreibweise der Konzeptdokumente) */
export function formatHours(minutes: number) {
  const value = Math.round(minutes / 6) / 10;
  return String(value).replace(".", ",");
}

/** 345 → "5 h 45 min"; 360 → "6 h" */
export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export type HoursTone = "over" | "under" | "ok" | "none";

/**
 * Abweichung „deutlich“ ab der Schwelle des Unternehmens (Standard 10 %).
 * Festanstellung: gegen das Soll. Stundenlohn: gegen Min./Max. pro Monat.
 */
export function hoursTone(planned: number, target: number, deviationPct: number): HoursTone {
  if (target <= 0) return "none";
  const tolerance = (target * deviationPct) / 100;
  if (planned > target + tolerance) return "over";
  if (planned < target - tolerance) return "under";
  return "ok";
}

export function hourlyTone(plannedMonth: number, minHours: number | null, maxHours: number | null): HoursTone {
  if (maxHours !== null && plannedMonth > maxHours * 60) return "over";
  if (minHours !== null && plannedMonth < minHours * 60) return "under";
  return minHours === null && maxHours === null ? "none" : "ok";
}

// Tagesansicht -----------------------------------------------------------------------------------

export type TimedShift = { starts: string; ends: string };

/**
 * Anwesende Personen pro Zeitschritt (Standard 30 Min.) zwischen from und to (Minuten).
 * Eine Schicht zählt in einem Schritt, wenn sie ihn überlappt.
 */
export function coverage(shifts: readonly TimedShift[], from: number, to: number, step = 30) {
  const slots: { start: number; count: number }[] = [];
  for (let start = from; start < to; start += step) {
    const end = Math.min(start + step, to);
    const count = shifts.filter((s) => toMinutes(s.starts) < end && toMinutes(s.ends) > start).length;
    slots.push({ start, count });
  }
  return slots;
}

/** Liegt der Zeitschritt in einer der Öffnungsspannen? */
export function withinSpans(start: number, spans: readonly [string, string][]) {
  return spans.some(([a, b]) => start >= toMinutes(a) && start < toMinutes(b));
}

// Konflikte ----------------------------------------------------------------------------------------

export type Severity = "block" | "warning" | "info";
export type Conflict = { code: string; severity: Severity; detail: Record<string, unknown> };

const RANK: Record<Severity, number> = { block: 3, warning: 2, info: 1 };

/** Schwerste Stufe einer Liste (für das Symbol an der Schicht) */
export function worstSeverity(conflicts: readonly Conflict[]): Severity | null {
  return conflicts.reduce<Severity | null>((worst, c) => (!worst || RANK[c.severity] > RANK[worst] ? c.severity : worst), null);
}

export function toConflict(row: { code: string; severity: string; detail: unknown }): Conflict {
  const severity = (["block", "warning", "info"].includes(row.severity) ? row.severity : "info") as Severity;
  const detail = row.detail && typeof row.detail === "object" && !Array.isArray(row.detail) ? (row.detail as Record<string, unknown>) : {};
  return { code: row.code, severity, detail };
}
