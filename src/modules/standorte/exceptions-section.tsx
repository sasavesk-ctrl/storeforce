"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Field } from "@/components/field";
import { FormDialog } from "@/components/form-dialog";
import { NativeSelect } from "@/components/native-select";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/format";
import { deleteException, saveException } from "./actions";
import { formatSpans, type Span } from "./hours";
import { SpansEditor } from "./spans-editor";

export type ExceptionRow = {
  id: string;
  dateFrom: string;
  dateTo: string;
  kind: "closed" | "hours";
  label: string;
  isHoliday: boolean;
  spans: Span[];
  past: boolean;
};

/** Felder einer Ausnahme; die Zeiten erscheinen nur bei „abweichende Zeiten“. */
function ExceptionFields({ row, idPrefix }: { row?: ExceptionRow; idPrefix: string }) {
  const t = useTranslations("locations.exceptions");
  const [kind, setKind] = useState<ExceptionRow["kind"]>(row?.kind ?? "closed");
  return (
    <>
      <Field label={t("label")} htmlFor={`${idPrefix}label`} required hint={t("labelHint")}>
        <Input id={`${idPrefix}label`} name="label" required maxLength={80} defaultValue={row?.label} className="h-10" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("dateFrom")} htmlFor={`${idPrefix}from`} required>
          <Input id={`${idPrefix}from`} name="dateFrom" type="date" required defaultValue={row?.dateFrom} className="h-10" />
        </Field>
        <Field label={t("dateTo")} htmlFor={`${idPrefix}to`} hint={t("dateToHint")}>
          <Input id={`${idPrefix}to`} name="dateTo" type="date" defaultValue={row && row.dateTo !== row.dateFrom ? row.dateTo : ""} className="h-10" />
        </Field>
      </div>
      <Field label={t("kind")} htmlFor={`${idPrefix}kind`} required>
        <NativeSelect id={`${idPrefix}kind`} name="kind" value={kind} onChange={(e) => setKind(e.target.value as ExceptionRow["kind"])}>
          <option value="closed">{t("kinds.closed")}</option>
          <option value="hours">{t("kinds.hours")}</option>
        </NativeSelect>
      </Field>
      {kind === "hours" ? (
        <div className="grid gap-1.5">
          <p className="text-sm font-medium">{t("hours")}</p>
          <SpansEditor name="spans" idPrefix={`${idPrefix}span`} initial={row?.spans.length ? row.spans : undefined} />
        </div>
      ) : null}
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="isHoliday" defaultChecked={row?.isHoliday} className="mt-0.5 size-4 accent-brand" />
        <span>
          {t("isHoliday")}
          <span className="block text-xs text-ink-muted">{t("isHolidayHint")}</span>
        </span>
      </label>
    </>
  );
}

function DeleteExceptionButton({ row, locationId }: { row: ExceptionRow; locationId: string }) {
  const t = useTranslations();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      aria-label={t("locations.exceptions.deleteOf", { label: row.label })}
      onClick={() => {
        if (!window.confirm(t("locations.exceptions.deleteConfirm", { label: row.label }))) return;
        startTransition(async () => {
          const r = await deleteException(row.id, locationId);
          if (r?.error) toast.error(t(r.error));
          else if (r?.success) toast.success(t(r.success));
        });
      }}
    >
      <Trash2 />
    </Button>
  );
}

function ExceptionItem({ row, locationId, canEdit }: { row: ExceptionRow; locationId: string; canEdit: boolean }) {
  const t = useTranslations("locations.exceptions");
  const dates = row.dateFrom === row.dateTo ? formatDate(row.dateFrom) : `${formatDate(row.dateFrom)} – ${formatDate(row.dateTo)}`;
  return (
    <li className="flex flex-wrap items-center gap-3 px-3 py-2.5" data-testid="exception-row">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">
          {row.label}
          {row.isHoliday ? <StatusBadge tone="info" className="ml-2 align-middle">{t("holidayBadge")}</StatusBadge> : null}
        </p>
        <p className="text-xs text-ink-muted tabular-nums">
          {dates} · {row.kind === "closed" ? t("kinds.closed") : formatSpans(row.spans)}
        </p>
      </div>
      {canEdit ? (
        <span className="flex gap-1">
          <FormDialog
            trigger={<Pencil aria-label={t("editOf", { label: row.label })} />}
            variant="ghost"
            size="sm"
            title={t("edit")}
            submit={t("save")}
            action={saveException}
          >
            <input type="hidden" name="location" value={locationId} />
            <input type="hidden" name="exception" value={row.id} />
            <ExceptionFields row={row} idPrefix={`exc-${row.id}-`} />
          </FormDialog>
          <DeleteExceptionButton row={row} locationId={locationId} />
        </span>
      ) : null}
    </li>
  );
}

/** Ausnahmen (E26): kommende oben, vergangene eingeklappt. */
export function ExceptionsSection({ locationId, rows, canEdit }: { locationId: string; rows: ExceptionRow[]; canEdit: boolean }) {
  const t = useTranslations("locations.exceptions");
  const upcoming = rows.filter((r) => !r.past);
  const past = rows.filter((r) => r.past);
  return (
    <div className="grid gap-3" data-testid="exceptions">
      {upcoming.length === 0 ? (
        <p className="text-sm text-ink-muted">{t("none")}</p>
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line">
          {upcoming.map((r) => (
            <ExceptionItem key={r.id} row={r} locationId={locationId} canEdit={canEdit} />
          ))}
        </ul>
      )}
      {past.length > 0 ? (
        <details className="rounded-md border border-line">
          <summary className="cursor-pointer px-3 py-2 text-sm text-ink-muted">{t("past", { count: past.length })}</summary>
          <ul className="divide-y divide-line border-t border-line">
            {past.map((r) => (
              <ExceptionItem key={r.id} row={r} locationId={locationId} canEdit={canEdit} />
            ))}
          </ul>
        </details>
      ) : null}
      {canEdit ? (
        <div>
          <FormDialog
            trigger={
              <>
                <Plus />
                {t("add")}
              </>
            }
            title={t("add")}
            description={t("addHint")}
            submit={t("save")}
            action={saveException}
          >
            <input type="hidden" name="location" value={locationId} />
            <ExceptionFields idPrefix="exc-new-" />
          </FormDialog>
        </div>
      ) : null}
    </div>
  );
}
