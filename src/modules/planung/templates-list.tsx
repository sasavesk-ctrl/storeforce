"use client";

import { useTranslations } from "next-intl";
import { Pencil, Plus } from "lucide-react";
import { Field } from "@/components/field";
import { FormDialog } from "@/components/form-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Input } from "@/components/ui/input";
import { saveTemplate } from "./actions";

export type TemplateRow = { id: string; name: string; starts: string; ends: string; breakMinutes: number; active: boolean };

const toEndField = (v: string) => (v === "24:00" ? "00:00" : v);

function TemplateFields({ row, idPrefix }: { row?: TemplateRow; idPrefix: string }) {
  const t = useTranslations("planning");
  return (
    <>
      <Field label={t("templates.name")} htmlFor={`${idPrefix}name`} required hint={t("templates.nameHint")}>
        <Input id={`${idPrefix}name`} name="name" required maxLength={40} defaultValue={row?.name} className="h-10" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("shift.starts")} htmlFor={`${idPrefix}starts`} required>
          <Input id={`${idPrefix}starts`} name="starts" type="time" step={300} required defaultValue={row?.starts ?? "08:00"} className="h-10" />
        </Field>
        <Field label={t("shift.ends")} htmlFor={`${idPrefix}ends`} required>
          <Input id={`${idPrefix}ends`} name="ends" type="time" step={300} required defaultValue={toEndField(row?.ends ?? "14:00")} className="h-10" />
        </Field>
        <Field label={t("shift.break")} htmlFor={`${idPrefix}break`} required>
          <Input id={`${idPrefix}break`} name="breakMinutes" type="number" min={0} max={180} step={5} required defaultValue={row?.breakMinutes ?? 15} className="h-10" />
        </Field>
      </div>
      <p className="-mt-2 text-xs text-ink-muted">{t("shift.endsHint")}</p>
      {row ? (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={row.active} className="mt-0.5 size-4 accent-brand" />
          <span>
            {t("templates.active")}
            <span className="block text-xs text-ink-muted">{t("templates.activeHint")}</span>
          </span>
        </label>
      ) : null}
    </>
  );
}

function Item({ row, locationId, canEdit }: { row: TemplateRow; locationId: string | null; canEdit: boolean }) {
  const t = useTranslations("planning");
  return (
    <li className="flex flex-wrap items-center gap-3 px-3 py-2.5" data-testid="template-row">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">
          {row.name}
          {row.active ? null : <StatusBadge tone="neutral" className="ml-2 align-middle">{t("templates.inactiveBadge")}</StatusBadge>}
        </p>
        <p className="text-xs text-ink-muted tabular-nums">
          {row.starts}–{row.ends} · {t("break", { minutes: row.breakMinutes })}
        </p>
      </div>
      {canEdit ? (
        <FormDialog
          trigger={<Pencil aria-label={t("templates.editOf", { name: row.name })} />}
          variant="ghost"
          size="sm"
          title={t("templates.edit")}
          submit={t("templates.save")}
          action={saveTemplate}
        >
          <input type="hidden" name="id" value={row.id} />
          {locationId ? <input type="hidden" name="location" value={locationId} /> : null}
          <TemplateFields row={row} idPrefix={`tpl-${row.id}-`} />
        </FormDialog>
      ) : null}
    </li>
  );
}

/** Vorlagen einer Ebene (Unternehmen: locationId null, sonst Filiale). Nie löschen, nur deaktivieren. */
export function TemplatesList({ rows, locationId, canEdit, testId }: { rows: TemplateRow[]; locationId: string | null; canEdit: boolean; testId?: string }) {
  const t = useTranslations("planning");
  const active = rows.filter((r) => r.active);
  const inactive = rows.filter((r) => !r.active);
  return (
    <div className="grid gap-3" data-testid={testId}>
      {active.length === 0 ? (
        <p className="text-sm text-ink-muted">{t("templates.none")}</p>
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line">
          {active.map((r) => (
            <Item key={r.id} row={r} locationId={locationId} canEdit={canEdit} />
          ))}
        </ul>
      )}
      {inactive.length ? (
        <details className="rounded-md border border-line">
          <summary className="cursor-pointer px-3 py-2 text-sm text-ink-muted">{t("templates.inactive", { count: inactive.length })}</summary>
          <ul className="divide-y divide-line border-t border-line">
            {inactive.map((r) => (
              <Item key={r.id} row={r} locationId={locationId} canEdit={canEdit} />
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
                {t("templates.add")}
              </>
            }
            title={t("templates.add")}
            submit={t("templates.save")}
            action={saveTemplate}
          >
            {locationId ? <input type="hidden" name="location" value={locationId} /> : null}
            <TemplateFields idPrefix={`tpl-new-${locationId ?? "company"}-`} />
          </FormDialog>
        </div>
      ) : null}
    </div>
  );
}
