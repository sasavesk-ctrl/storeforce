import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { formatSpans, isoWeekday, type LocationDay, type Weekday } from "./hours";

/** Tage mit tatsächlichen Öffnungszeiten (Ausnahmen und Feiertage eingerechnet). */
export function DaysPreview({ days, dayNames, today }: { days: LocationDay[]; dayNames: Record<Weekday, string>; today: string }) {
  const t = useTranslations("locations.preview");
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7" data-testid="days-preview">
      {days.map((d) => {
        const [, month, day] = d.day.split("-");
        const special = d.source === "exception" || d.source === "holiday" || (d.label && d.holidayKey);
        return (
          <li
            key={d.day}
            data-testid="preview-day"
            data-day={d.day}
            className={cn(
              "rounded-md border p-2 text-xs",
              d.day === today ? "border-brand" : "border-line",
              d.isOpen ? "bg-surface-raised" : "bg-surface-sunken",
            )}
          >
            <p className="font-medium text-ink">
              {dayNames[isoWeekday(d.day)]} {Number(day)}.{Number(month)}.
            </p>
            <p className={cn("mt-1 tabular-nums", d.isOpen ? "text-ink" : "text-ink-muted")}>
              {d.isOpen ? formatSpans(d.spans) : d.source === "none" ? t("noHours") : t("closed")}
            </p>
            {special && d.label ? <p className="mt-1 truncate text-warning" title={d.label}>{d.label}</p> : null}
          </li>
        );
      })}
    </ol>
  );
}
