"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Copy, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_SPANS, WEEKDAYS, type Span, type Week, type Weekday } from "./hours";

/** Zeitspannen eines Tages bearbeiten (bis zu drei, 5-Minuten-Raster). */
function SpanRows({
  spans,
  onChange,
  idPrefix,
  dayLabel,
}: {
  spans: Span[];
  onChange: (spans: Span[]) => void;
  idPrefix: string;
  dayLabel?: string;
}) {
  const t = useTranslations("locations.hours");
  const update = (i: number, part: 0 | 1, value: string) =>
    onChange(spans.map((s, j) => (j === i ? ((part === 0 ? [value, s[1]] : [s[0], value]) as Span) : s)));
  return (
    <div className="grid gap-2">
      {spans.map((span, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2" data-testid="span-row">
          <Input
            id={`${idPrefix}-${i}-from`}
            type="time"
            step={300}
            value={span[0]}
            onChange={(e) => update(i, 0, e.target.value)}
            aria-label={dayLabel ? t("fromOf", { day: dayLabel }) : t("from")}
            className="h-9 w-28"
            required
          />
          <span className="text-ink-muted">–</span>
          <Input
            id={`${idPrefix}-${i}-to`}
            type="time"
            step={300}
            value={span[1]}
            onChange={(e) => update(i, 1, e.target.value)}
            aria-label={dayLabel ? t("toOf", { day: dayLabel }) : t("to")}
            className="h-9 w-28"
            required
          />
          <Button type="button" variant="ghost" size="sm" aria-label={t("removeSpan")} onClick={() => onChange(spans.filter((_, j) => j !== i))}>
            <X />
          </Button>
        </div>
      ))}
      {spans.length < MAX_SPANS ? (
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              const last = spans.at(-1);
              onChange([...spans, last ? [last[1], last[1] < "18:00" ? "18:00" : "23:55"] : ["09:00", "18:00"]]);
            }}
          >
            <Plus />
            {spans.length === 0 ? t("addFirstSpan") : t("addSpan")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Zeitspannen für Ausnahme oder Feiertag; Wert als JSON im Feld `name`. */
export function SpansEditor({ name, initial = [["09:00", "17:00"]], idPrefix }: { name: string; initial?: Span[]; idPrefix: string }) {
  const [spans, setSpans] = useState<Span[]>(initial);
  return (
    <>
      <input type="hidden" name={name} value={JSON.stringify(spans)} />
      <SpanRows spans={spans} onChange={setSpans} idPrefix={idPrefix} />
    </>
  );
}

/** Öffnungszeiten einer Woche; Wert als JSON im Feld `week`. Leerer Tag = geschlossen. */
export function WeekEditor({ initial, dayNames }: { initial: Week; dayNames: Record<Weekday, string> }) {
  const t = useTranslations("locations.hours");
  const [week, setWeek] = useState<Week>(initial);
  const setDay = (day: Weekday, spans: Span[]) => setWeek((w) => ({ ...w, [day]: spans }));
  return (
    <div className="grid gap-3" data-testid="week-editor">
      <input type="hidden" name="week" value={JSON.stringify(week)} />
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setWeek((w) => ({ ...w, 2: [...w[1]], 3: [...w[1]], 4: [...w[1]], 5: [...w[1]] }))}
        >
          <Copy />
          {t("copyMonday")}
        </Button>
      </div>
      <ul className="divide-y divide-line rounded-md border border-line">
        {WEEKDAYS.map((day) => (
          <li key={day} className="grid gap-2 px-3 py-2.5 sm:grid-cols-[6rem_minmax(0,1fr)] sm:items-start" data-testid={`day-${day}`}>
            <div className="pt-1.5">
              <p className="text-sm font-medium text-ink">{dayNames[day]}</p>
              {week[day].length === 0 ? <p className="text-xs text-ink-muted">{t("closed")}</p> : null}
            </div>
            <SpanRows spans={week[day]} onChange={(s) => setDay(day, s)} idPrefix={`day-${day}`} dayLabel={dayNames[day]} />
          </li>
        ))}
      </ul>
    </div>
  );
}
