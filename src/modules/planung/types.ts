import type { Conflict } from "./plan";

/** Eine Schicht im Wochenplan (Zeiten als "HH:MM", Ende bis "24:00") */
export type PlanShift = {
  id: string;
  day: string;
  starts: string;
  ends: string;
  breakMinutes: number;
  employeeId: string | null;
  templateId: string | null;
  templateName: string | null;
  version: number;
  conflicts: Conflict[];
};

/** Eine Zeile im Wochenplan: Person mit geplanten Stunden und Soll (Minuten) */
export type PlanRow = {
  employeeId: string;
  name: string;
  home: boolean;
  kind: "salaried" | "hourly" | null;
  pensumPct: number | null;
  minHoursMonth: number | null;
  maxHoursMonth: number | null;
  weekPlanned: number;
  weekTarget: number;
  monthPlanned: number;
  monthTarget: number;
  monthLabel: string;
};

/** Ein Tag der Filiale (aus public.location_days) */
export type PlanDay = {
  day: string;
  weekdayShort: string;
  weekdayLong: string;
  isOpen: boolean;
  spans: [string, string][];
  label: string | null;
  source: string;
};

export type PlanTemplate = {
  id: string;
  name: string;
  starts: string;
  ends: string;
  breakMinutes: number;
  scope: "company" | "location";
};
