"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { createEmployee, updateEmployee, type EmployeeFormState } from "./actions";
import { weeklyTarget, type EmploymentKind } from "./people";
import type { AnchorOption } from "./queries";

export type EmployeeValues = {
  employee?: string;
  firstName: string;
  lastName: string;
  personnelNumber: string;
  email: string;
  phone: string;
  entryDate: string;
  exitDate: string;
  anchor: string;
};

export type TermValues = { kind: EmploymentKind; pensum: string; minHours: string; maxHours: string };

/** Felder der Anstellung: Festanstellung mit Pensum oder Stundenlohn mit Min./Max. (E19) */
export function TermFields({ initial, weeklyHours, idPrefix = "" }: { initial?: Partial<TermValues>; weeklyHours: number; idPrefix?: string }) {
  const t = useTranslations("employees");
  const [kind, setKind] = useState<EmploymentKind>(initial?.kind ?? "salaried");
  const [pensum, setPensum] = useState(initial?.pensum ?? "100");
  const p = Number(pensum.replace(",", "."));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={t("fields.kind")} htmlFor={`${idPrefix}kind`} required>
        <NativeSelect id={`${idPrefix}kind`} name="kind" value={kind} onChange={(e) => setKind(e.target.value as EmploymentKind)}>
          <option value="salaried">{t("kind.salaried")}</option>
          <option value="hourly">{t("kind.hourly")}</option>
        </NativeSelect>
      </Field>
      {kind === "salaried" ? (
        <Field
          label={t("fields.pensum")}
          htmlFor={`${idPrefix}pensum`}
          required
          hint={p > 0 && p <= 100 ? t("weeklyTarget", { pensum: p, hours: weeklyTarget(p, weeklyHours) }) : undefined}
        >
          <Input
            id={`${idPrefix}pensum`}
            name="pensum"
            inputMode="decimal"
            value={pensum}
            onChange={(e) => setPensum(e.target.value)}
            required
          />
        </Field>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("fields.minHours")} htmlFor={`${idPrefix}minHours`}>
            <Input id={`${idPrefix}minHours`} name="minHours" inputMode="decimal" defaultValue={initial?.minHours ?? ""} />
          </Field>
          <Field label={t("fields.maxHours")} htmlFor={`${idPrefix}maxHours`}>
            <Input id={`${idPrefix}maxHours`} name="maxHours" inputMode="decimal" defaultValue={initial?.maxHours ?? ""} />
          </Field>
        </div>
      )}
    </div>
  );
}

/** Auswahl der Verankerung: Standorte und Pools (E7) */
export function AnchorSelect({ options, value, name = "anchor", id = "anchor" }: { options: AnchorOption[]; value?: string; name?: string; id?: string }) {
  const t = useTranslations("employees");
  const locations = options.filter((o) => o.group === "location");
  const pools = options.filter((o) => o.group === "pool");
  return (
    <NativeSelect id={id} name={name} defaultValue={value ?? ""} required>
      <option value="" disabled>
        {t("fields.anchorChoose")}
      </option>
      {locations.length ? (
        <optgroup label={t("fields.anchorLocations")}>
          {locations.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </optgroup>
      ) : null}
      {pools.length ? (
        <optgroup label={t("fields.anchorPools")}>
          {pools.map((o) => (
            <option key={o.value} value={o.value}>
              {t("poolAt", { name: o.label })}
            </option>
          ))}
        </optgroup>
      ) : null}
    </NativeSelect>
  );
}

/** Stammdaten erfassen (mit erster Anstellung) oder bearbeiten */
export function EmployeeForm({
  mode,
  initial,
  anchors,
  weeklyHours,
  readOnly,
}: {
  mode: "create" | "edit";
  initial?: EmployeeValues;
  anchors: AnchorOption[];
  weeklyHours: number;
  readOnly?: boolean;
}) {
  const t = useTranslations();
  const [state, action] = useActionState<EmployeeFormState, FormData>(mode === "create" ? createEmployee : updateEmployee, undefined);
  const v = { ...initial, ...state?.values } as Partial<EmployeeValues> & Record<string, string | undefined>;
  useEffect(() => {
    if (state?.success) toast.success(t(state.success));
  }, [state, t]);

  return (
    <form action={action} className="grid gap-4" data-testid="employee-form">
      {initial?.employee ? <input type="hidden" name="employee" value={initial.employee} /> : null}
      <FormMessage error={state?.error} />
      <fieldset disabled={readOnly} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("employees.fields.firstName")} htmlFor="firstName" required>
            <Input id="firstName" name="firstName" defaultValue={v.firstName} required maxLength={100} autoComplete="off" />
          </Field>
          <Field label={t("employees.fields.lastName")} htmlFor="lastName" required>
            <Input id="lastName" name="lastName" defaultValue={v.lastName} required maxLength={100} autoComplete="off" />
          </Field>
          <Field label={t("employees.fields.personnelNumber")} htmlFor="personnelNumber" hint={t("employees.fields.personnelNumberHint")}>
            <Input id="personnelNumber" name="personnelNumber" defaultValue={v.personnelNumber} maxLength={30} autoComplete="off" />
          </Field>
          <Field label={t("employees.fields.anchor")} htmlFor="anchor" required hint={t("employees.fields.anchorHint")}>
            <AnchorSelect options={anchors} value={v.anchor} />
          </Field>
          <Field label={t("employees.fields.email")} htmlFor="email">
            <Input id="email" name="email" type="email" defaultValue={v.email} autoComplete="off" />
          </Field>
          <Field label={t("employees.fields.phone")} htmlFor="phone">
            <Input id="phone" name="phone" type="tel" defaultValue={v.phone} maxLength={40} autoComplete="off" />
          </Field>
          <Field label={t("employees.fields.entryDate")} htmlFor="entryDate" required>
            <Input id="entryDate" name="entryDate" type="date" defaultValue={v.entryDate} required />
          </Field>
          <Field label={t("employees.fields.exitDate")} htmlFor="exitDate" hint={t("employees.fields.exitDateHint")}>
            <Input id="exitDate" name="exitDate" type="date" defaultValue={v.exitDate} />
          </Field>
        </div>
        {mode === "create" ? (
          <div className="grid gap-3 border-t border-line pt-4">
            <h2 className="text-sm font-semibold text-ink">{t("employees.terms.firstTitle")}</h2>
            <TermFields
              weeklyHours={weeklyHours}
              initial={{
                kind: (v.kind as EmploymentKind | undefined) ?? "salaried",
                pensum: v.pensum ?? "100",
                minHours: v.minHours ?? "",
                maxHours: v.maxHours ?? "",
              }}
            />
          </div>
        ) : null}
      </fieldset>
      {readOnly ? null : (
        <div>
          <SubmitButton>{mode === "create" ? t("employees.create") : t("common.save")}</SubmitButton>
        </div>
      )}
    </form>
  );
}
