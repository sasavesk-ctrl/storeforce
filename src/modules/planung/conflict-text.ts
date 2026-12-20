import type { Conflict } from "./plan";

type T = (key: string, values?: Record<string, string | number>) => string;

/** Zahl aus der Datenbank (z. B. 10.5) in Schweizer Schreibweise der Konzepte: "10,5" */
const num = (value: unknown) => String(value ?? "").replace(".", ",").replace(/,0$/, "");

/** Text einer Konfliktmeldung (Übersetzungen unter planning.conflicts) */
export function conflictText(t: T, c: Conflict) {
  const d = c.detail;
  switch (c.code) {
    case "double_booking":
      return d.same_location ? t("double_booking", { starts: String(d.starts), ends: String(d.ends) }) : t("double_booking_other");
    case "rest_short":
      return t("rest_short", { hours: num(d.hours), required: num(d.required) });
    case "consecutive_days":
      return t("consecutive_days", { days: Number(d.days), max: Number(d.max) });
    case "weekly_max":
      return t("weekly_max", { hours: num(d.hours), max: num(d.max) });
    case "break_short":
      return t("break_short", { required: Number(d.required) });
    case "employment":
      return t(`employment_${d.reason === "inactive" ? "inactive" : d.reason === "before_entry" ? "before_entry" : "after_exit"}`);
    case "closed_day":
      return d.label ? t("closed_day_label", { label: String(d.label) }) : t("closed_day");
    case "outside_hours":
      return t("outside_hours", { from: String(d.from), to: String(d.to) });
    case "hours_over":
      return t(d.period === "month" ? "hours_over_month" : "hours_over_week", { hours: num(d.hours), target: num(d.target) });
    default:
      return t("unknown");
  }
}
