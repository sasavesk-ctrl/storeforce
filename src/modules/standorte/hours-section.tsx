"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { Field } from "@/components/field";
import { FormDialog } from "@/components/form-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/format";
import { deleteOpeningHours, saveOpeningHours } from "./actions";
import { emptyWeek, summarizeWeek, type Week, type Weekday } from "./hours";
import { WeekEditor } from "./spans-editor";

export type HoursSetRow = {
  id: string;
  validFrom: string;
  validUntil: string | null;
  week: Week;
  latest: boolean;
  locked: boolean;
  current: boolean;
  future: boolean;
};

function DeleteSetButton({ setId, locationId }: { setId: string; locationId: string }) {
  const t = useTranslations();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      aria-label={t("locations.hours.delete")}
      onClick={() => {
        if (!window.confirm(t("locations.hours.deleteConfirm"))) return;
        startTransition(async () => {
          const r = await deleteOpeningHours(setId, locationId);
          if (r?.error) toast.error(t(r.error));
          else if (r?.success) toast.success(t(r.success));
        });
      }}
    >
      <Trash2 />
    </Button>
  );
}

/** Wochenübersicht: zusammengefasste Tage, z. B. „Mo–Fr 09:00–19:00“ */
export function WeekSummary({ week, dayNames }: { week: Week; dayNames: Record<Weekday, string> }) {
  const t = useTranslations("locations.hours");
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
      {summarizeWeek(week, dayNames).map((g) => (
        <div key={g.days} className="contents">
          <dt className="text-ink-muted">{g.days}</dt>
          <dd className={g.hours ? "text-ink tabular-nums" : "text-ink-muted"}>{g.hours ?? t("closed")}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Öffnungszeiten mit Historie (E24, E74): neuester Satz oben, nur er ist änderbar. */
export function HoursSection({
  locationId,
  sets,
  canEdit,
  dayNames,
}: {
  locationId: string;
  sets: HoursSetRow[];
  canEdit: boolean;
  dayNames: Record<Weekday, string>;
}) {
  const t = useTranslations("locations.hours");
  const latest = sets.find((s) => s.latest);

  return (
    <div className="grid gap-3" data-testid="hours">
      {sets.length === 0 ? <p className="text-sm text-ink-muted">{t("none")}</p> : null}
      <ul className="grid gap-3">
        {sets.map((set) => (
          <li key={set.id} className="rounded-md border border-line p-3" data-testid="hours-set">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 text-sm font-medium text-ink">
                {set.validUntil
                  ? t("range", { from: formatDate(set.validFrom), until: formatDate(set.validUntil) })
                  : t("since", { from: formatDate(set.validFrom) })}
              </p>
              {set.current ? <StatusBadge tone="success">{t("current")}</StatusBadge> : null}
              {set.future ? <StatusBadge tone="info">{t("planned")}</StatusBadge> : null}
              {set.locked ? (
                <span className="inline-flex items-center gap-1 text-xs text-ink-muted" title={t("lockedHint")}>
                  <Lock className="size-3.5" />
                  {t("locked")}
                </span>
              ) : canEdit ? (
                <span className="flex gap-1">
                  <FormDialog
                    trigger={<Pencil aria-label={t("edit")} />}
                    variant="ghost"
                    size="sm"
                    wide
                    title={t("edit")}
                    submit={t("save")}
                    action={saveOpeningHours}
                  >
                    <input type="hidden" name="location" value={locationId} />
                    <input type="hidden" name="set" value={set.id} />
                    <Field label={t("validFrom")} htmlFor={`edit-from-${set.id}`} required>
                      <Input id={`edit-from-${set.id}`} name="validFrom" type="date" defaultValue={set.validFrom} required className="h-10 sm:w-48" />
                    </Field>
                    <WeekEditor initial={set.week} dayNames={dayNames} />
                  </FormDialog>
                  <DeleteSetButton setId={set.id} locationId={locationId} />
                </span>
              ) : null}
            </div>
            <WeekSummary week={set.week} dayNames={dayNames} />
          </li>
        ))}
      </ul>
      {canEdit ? (
        <div>
          <FormDialog
            trigger={
              <>
                <Plus />
                {t("add")}
              </>
            }
            wide
            title={t("add")}
            description={t("addHint")}
            submit={t("save")}
            action={saveOpeningHours}
          >
            <input type="hidden" name="location" value={locationId} />
            <Field label={t("validFrom")} htmlFor="new-hours-from" required>
              <Input id="new-hours-from" name="validFrom" type="date" required className="h-10 sm:w-48" />
            </Field>
            <WeekEditor initial={latest?.week ?? emptyWeek()} dayNames={dayNames} />
          </FormDialog>
        </div>
      ) : null}
    </div>
  );
}
