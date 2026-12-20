"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { FormDialog } from "@/components/form-dialog";
import { StatusBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import { saveHolidayChoice } from "./actions";
import { formatSpans, type Span } from "./hours";
import { SpansEditor } from "./spans-editor";

export type HolidayRow = {
  key: string;
  name: string;
  day: string;
  weekday: string;
  choice: "closed" | "hours" | "regular";
  spans: Span[];
  /** Eine eigene Ausnahme deckt den Tag ab und geht vor */
  coveredBy: string | null;
};

function ChoiceFields({ row }: { row: HolidayRow }) {
  const t = useTranslations("locations.holidays");
  const [choice, setChoice] = useState(row.choice);
  return (
    <fieldset className="grid gap-2">
      <legend className="sr-only">{t("choice")}</legend>
      {(["closed", "hours", "regular"] as const).map((c) => (
        <label key={c} className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="choice"
            value={c}
            checked={choice === c}
            onChange={() => setChoice(c)}
            className="mt-0.5 size-4 accent-brand"
          />
          <span>
            {t(`choices.${c}`)}
            <span className="block text-xs text-ink-muted">{t(`choiceHints.${c}`)}</span>
          </span>
        </label>
      ))}
      {choice === "hours" ? (
        <div className="mt-2 ml-6">
          <SpansEditor name="spans" idPrefix={`hol-${row.key}`} initial={row.spans.length ? row.spans : [["10:00", "16:00"]]} />
        </div>
      ) : null}
    </fieldset>
  );
}

/** Feiertage des Kantons (E25, E71): automatisch geschlossen, pro Datum änderbar. */
export function HolidaysSection({
  locationId,
  year,
  cantonName,
  rows,
  canEdit,
}: {
  locationId: string;
  year: number;
  cantonName: string;
  rows: HolidayRow[];
  canEdit: boolean;
}) {
  const t = useTranslations("locations.holidays");
  const yearLink = (y: number) => ({ pathname: `/standorte/${locationId}`, query: { jahr: y } });
  return (
    <div className="grid gap-3" data-testid="holidays">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">{t("intro", { canton: cantonName })}</p>
        <nav aria-label={t("yearNav")} className="flex items-center gap-1">
          <Link href={yearLink(year - 1)} scroll={false} className="rounded-md p-1.5 text-ink-muted hover:bg-surface-sunken hover:text-ink" aria-label={t("prevYear")}>
            <ChevronLeft className="size-4" />
          </Link>
          <span className="min-w-12 text-center text-sm font-semibold text-ink tabular-nums" data-testid="holiday-year">
            {year}
          </span>
          <Link href={yearLink(year + 1)} scroll={false} className="rounded-md p-1.5 text-ink-muted hover:bg-surface-sunken hover:text-ink" aria-label={t("nextYear")}>
            <ChevronRight className="size-4" />
          </Link>
        </nav>
      </div>
      <ul className="divide-y divide-line rounded-md border border-line">
        {rows.map((row) => (
          <li key={`${row.key}-${row.day}`} className="flex flex-wrap items-center gap-3 px-3 py-2.5" data-testid="holiday-row">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink">{row.name}</p>
              <p className="text-xs text-ink-muted tabular-nums">
                {row.weekday}, {formatDate(row.day)}
              </p>
            </div>
            {row.coveredBy ? (
              <StatusBadge tone="neutral">{t("coveredBy", { label: row.coveredBy })}</StatusBadge>
            ) : row.choice === "closed" ? (
              <StatusBadge tone="neutral">{t("autoClosed")}</StatusBadge>
            ) : row.choice === "hours" ? (
              <StatusBadge tone="warning">{t("openHours", { hours: formatSpans(row.spans) ?? "" })}</StatusBadge>
            ) : (
              <StatusBadge tone="info">{t("regular")}</StatusBadge>
            )}
            {canEdit && !row.coveredBy ? (
              <FormDialog
                trigger={<Pencil aria-label={t("editOf", { name: row.name })} />}
                variant="ghost"
                size="sm"
                title={t("editTitle", { name: row.name, date: formatDate(row.day) })}
                description={t("editHint")}
                submit={t("save")}
                action={saveHolidayChoice}
              >
                <input type="hidden" name="location" value={locationId} />
                <input type="hidden" name="holiday" value={row.key} />
                <input type="hidden" name="day" value={row.day} />
                <ChoiceFields row={row} />
              </FormDialog>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="text-xs text-ink-muted">{t("suggestionHint")}</p>
    </div>
  );
}
