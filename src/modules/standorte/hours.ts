/*
 * Öffnungszeiten (Block 4, E24, E74): reine Hilfsfunktionen für Formulare und Anzeige.
 * Die Datenbank prüft dieselben Regeln verbindlich (app.parse_spans, Trigger).
 */

/** Eine Zeitspanne als ["09:00", "12:00"] */
export type Span = [string, string];
/** Wochentag 1 = Montag … 7 = Sonntag (ISO) */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Week = Record<Weekday, Span[]>;

export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];
export const MAX_SPANS = 3;

const TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export type SpanError = "spans_invalid" | "span_order" | "span_grid" | "span_overlap" | "spans_too_many";

/** Prüft die Zeitspannen eines Tages; null = in Ordnung */
export function validateSpans(spans: readonly Span[]): SpanError | null {
  if (spans.length > MAX_SPANS) return "spans_too_many";
  const sorted = [...spans].sort((a, b) => a[0].localeCompare(b[0]));
  let prevEnd: string | null = null;
  for (const [from, to] of sorted) {
    if (!TIME.test(from) || !TIME.test(to)) return "spans_invalid";
    if (from >= to) return "span_order";
    if (Number(from.slice(3)) % 5 !== 0 || Number(to.slice(3)) % 5 !== 0) return "span_grid";
    if (prevEnd !== null && from < prevEnd) return "span_overlap";
    prevEnd = to;
  }
  return null;
}

export function emptyWeek(): Week {
  return { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
}

/** Woche aus JSON (Formular oder Datenbank); ungültige Form → null */
export function parseWeek(value: unknown): Week | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const week = emptyWeek();
  for (const [key, spans] of Object.entries(value as Record<string, unknown>)) {
    const day = Number(key);
    if (!WEEKDAYS.includes(day as Weekday) || !Array.isArray(spans)) return null;
    for (const span of spans) {
      if (!Array.isArray(span) || span.length !== 2 || typeof span[0] !== "string" || typeof span[1] !== "string") return null;
      week[day as Weekday].push([span[0], span[1]]);
    }
  }
  return week;
}

/** Erster Fehler der Woche mit Wochentag, sonst null */
export function validateWeek(week: Week): { day: Weekday; error: SpanError } | null {
  for (const day of WEEKDAYS) {
    const error = validateSpans(week[day]);
    if (error) return { day, error };
  }
  return null;
}

/** Zeilen aus der Datenbank (Wochentag, von, bis) als Woche */
export function weekFromRows(rows: readonly { weekday: number; starts: string; ends: string }[]): Week {
  const week = emptyWeek();
  for (const r of [...rows].sort((a, b) => a.starts.localeCompare(b.starts))) {
    week[r.weekday as Weekday]?.push([r.starts.slice(0, 5), r.ends.slice(0, 5)]);
  }
  return week;
}

/** „09:00–12:00, 13:30–18:30“; leer = null */
export function formatSpans(spans: readonly Span[]) {
  if (spans.length === 0) return null;
  return spans.map(([from, to]) => `${from}–${to}`).join(", ");
}

/**
 * Kurzfassung einer Woche: aufeinanderfolgende Tage mit gleichen Zeiten zusammengefasst,
 * z. B. [{ days: "Mo–Fr", hours: "09:00–19:00" }, { days: "So", hours: null }]
 */
export function summarizeWeek(week: Week, dayNames: Record<Weekday, string>) {
  const groups: { from: Weekday; to: Weekday; hours: string | null }[] = [];
  for (const day of WEEKDAYS) {
    const hours = formatSpans(week[day]);
    const last = groups.at(-1);
    if (last && last.hours === hours && last.to === day - 1) last.to = day;
    else groups.push({ from: day, to: day, hours });
  }
  return groups.map((g) => ({
    days: g.from === g.to ? dayNames[g.from] : `${dayNames[g.from]}–${dayNames[g.to]}`,
    hours: g.hours,
  }));
}

/** Historie der Sätze (E74): neuester zuerst, nur der jüngste ist änderbar */
export function setHistory<T extends { id: string; validFrom: string }>(sets: readonly T[], today: string) {
  const sorted = [...sets].sort((a, b) => b.validFrom.localeCompare(a.validFrom));
  // aktuell = jüngster Satz, der heute schon gilt (sonst der früheste künftige)
  const current = sorted.find((s) => s.validFrom <= today) ?? sorted.at(-1);
  return sorted.map((s, i) => ({
    ...s,
    validUntil: i === 0 ? null : dayBefore(sorted[i - 1].validFrom),
    latest: i === 0,
    locked: i > 0,
    current: s === current,
    future: s.validFrom > today,
  }));
}

/** Tag vor einem ISO-Datum */
export function dayBefore(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** ISO-Datum plus n Tage */
export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Wochentag eines ISO-Datums (1 = Montag) */
export function isoWeekday(iso: string): Weekday {
  const d = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return (d === 0 ? 7 : d) as Weekday;
}

/** Ostersonntag (gregorianisch); muss app.easter in der Datenbank entsprechen */
export function easter(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Tag aus location_days, wie ihn die Oberfläche braucht */
export type LocationDay = {
  day: string;
  isOpen: boolean;
  spans: Span[];
  source: "exception" | "holiday" | "regular" | "none";
  label: string | null;
  holidayKey: string | null;
};

export function toLocationDay(row: {
  day: string;
  is_open: boolean;
  spans: unknown;
  source: string;
  label: string | null;
  holiday_key: string | null;
}): LocationDay {
  const spans = Array.isArray(row.spans) ? (row.spans as Span[]) : [];
  const source = (["exception", "holiday", "regular", "none"].includes(row.source) ? row.source : "none") as LocationDay["source"];
  return { day: row.day, isOpen: row.is_open, spans, source, label: row.label, holidayKey: row.holiday_key };
}
