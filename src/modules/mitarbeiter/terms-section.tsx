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
import { addTerm, deleteTerm, updateTerm } from "./actions";
import { TermFields } from "./employee-form";
import { weeklyTarget, type TermRow } from "./people";

function DeleteTermButton({ termId, employeeId }: { termId: string; employeeId: string }) {
  const t = useTranslations();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      aria-label={t("employees.terms.delete")}
      onClick={() => {
        if (!window.confirm(t("employees.terms.deleteConfirm"))) return;
        startTransition(async () => {
          const r = await deleteTerm(termId, employeeId);
          if (r?.error) toast.error(t(r.error));
          else if (r?.success) toast.success(t(r.success));
        });
      }}
    >
      <Trash2 />
    </Button>
  );
}

/** Anstellung mit Historie (E19, E68): neuester Eintrag oben, nur er ist änderbar. */
export function TermsSection({
  employeeId,
  terms,
  weeklyHours,
  canEdit,
}: {
  employeeId: string;
  terms: TermRow[];
  weeklyHours: number;
  canEdit: boolean;
}) {
  const t = useTranslations("employees");
  const describe = (row: TermRow) =>
    row.kind === "salaried" && row.pensum !== null
      ? `${t("kind.salaried")} · ${t("pensumValue", { pensum: row.pensum })} · ${t("weeklyHoursValue", { hours: weeklyTarget(row.pensum, weeklyHours) })}`
      : [
          t("kind.hourly"),
          row.minHours !== null ? t("minHoursValue", { hours: row.minHours }) : null,
          row.maxHours !== null ? t("maxHoursValue", { hours: row.maxHours }) : null,
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    <div className="grid gap-3" data-testid="terms">
      <ul className="divide-y divide-line rounded-md border border-line">
        {terms.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5" data-testid="term-row">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink">{describe(row)}</p>
              <p className="text-xs text-ink-muted">
                {row.validUntil
                  ? t("terms.range", { from: formatDate(row.validFrom), until: formatDate(row.validUntil) })
                  : t("terms.since", { from: formatDate(row.validFrom) })}
              </p>
            </div>
            {row.current ? <StatusBadge tone="success">{t("terms.current")}</StatusBadge> : null}
            {row.locked ? (
              <span className="inline-flex items-center gap-1 text-xs text-ink-muted" title={t("terms.lockedHint")}>
                <Lock className="size-3.5" />
                {t("terms.locked")}
              </span>
            ) : canEdit ? (
              <span className="flex gap-1">
                <FormDialog
                  trigger={<Pencil aria-label={t("terms.edit")} />}
                  variant="ghost"
                  size="sm"
                  title={t("terms.edit")}
                  submit={t("terms.save")}
                  action={updateTerm}
                >
                  <input type="hidden" name="term" value={row.id} />
                  <input type="hidden" name="employee" value={employeeId} />
                  {row.first ? (
                    <input type="hidden" name="validFrom" value={row.validFrom} />
                  ) : (
                    <Field label={t("fields.validFrom")} htmlFor={`edit-from-${row.id}`} required>
                      <Input id={`edit-from-${row.id}`} name="validFrom" type="date" defaultValue={row.validFrom} required />
                    </Field>
                  )}
                  <TermFields
                    idPrefix="edit-"
                    weeklyHours={weeklyHours}
                    initial={{
                      kind: row.kind,
                      pensum: row.pensum?.toString() ?? "100",
                      minHours: row.minHours?.toString() ?? "",
                      maxHours: row.maxHours?.toString() ?? "",
                    }}
                  />
                </FormDialog>
                {!row.first ? <DeleteTermButton termId={row.id} employeeId={employeeId} /> : null}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {canEdit ? (
        <div>
          <FormDialog
            trigger={
              <>
                <Plus />
                {t("terms.add")}
              </>
            }
            title={t("terms.add")}
            description={t("terms.addHint")}
            submit={t("terms.save")}
            action={addTerm}
          >
            <input type="hidden" name="employee" value={employeeId} />
            <Field label={t("fields.validFrom")} htmlFor="new-from" required>
              <Input id="new-from" name="validFrom" type="date" required />
            </Field>
            <TermFields idPrefix="new-" weeklyHours={weeklyHours} />
          </FormDialog>
        </div>
      ) : null}
    </div>
  );
}
