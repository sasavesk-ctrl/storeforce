"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ImageUp, ShieldOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { grantSupport, removeLogo, revokeSupport, saveWeeklyHours, updateCompanyName, uploadLogo } from "./actions";
import { savePlanningRules } from "@/modules/planung/actions";

export function CompanyNameForm({ name, readOnly }: { name: string; readOnly: boolean }) {
  const t = useTranslations();
  const [state, action] = useActionState(updateCompanyName, undefined);
  return (
    <form action={action} className="grid gap-3">
      <FormMessage error={state?.error} success={state?.success} />
      <Field label={t("administration.company.name")} htmlFor="companyName">
        <div className="flex gap-2">
          <Input id="companyName" name="name" defaultValue={name} required maxLength={200} disabled={readOnly} className="h-10" />
          {readOnly ? null : <SubmitButton variant="outline">{t("platform.detail.save")}</SubmitButton>}
        </div>
      </Field>
    </form>
  );
}

export function WeeklyHoursForm({ hours, readOnly }: { hours: number; readOnly: boolean }) {
  const t = useTranslations();
  const [state, action] = useActionState(saveWeeklyHours, undefined);
  return (
    <form action={action} className="grid gap-3" data-testid="weekly-hours">
      <FormMessage error={state?.error} success={state?.success} />
      <Field label={t("administration.weeklyHours.label")} htmlFor="weeklyHours" hint={t("administration.weeklyHours.hint")}>
        <div className="flex gap-2">
          <Input id="weeklyHours" name="hours" inputMode="decimal" defaultValue={String(hours)} required disabled={readOnly} className="h-10 w-28" />
          {readOnly ? null : <SubmitButton variant="outline">{t("platform.detail.save")}</SubmitButton>}
        </div>
      </Field>
    </form>
  );
}

export function LogoForm({ logoUrl, readOnly }: { logoUrl: string | null; readOnly: boolean }) {
  const t = useTranslations();
  const [state, action] = useActionState(uploadLogo, undefined);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <div className="grid gap-3">
      <FormMessage error={state?.error} success={state?.success} />
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-16 w-40 items-center justify-center rounded-md border border-dashed border-line-strong bg-surface p-2">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt={t("administration.logo.current")} className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-xs text-ink-muted">{t("administration.logo.none")}</span>
          )}
        </div>
        {readOnly ? null : (
          <div className="flex flex-wrap gap-2">
            <form ref={formRef} action={action}>
              <Label htmlFor="logo" className="sr-only">
                {t("administration.logo.choose")}
              </Label>
              <input
                id="logo"
                name="logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={() => formRef.current?.requestSubmit()}
              />
              <Button type="button" variant="outline" size="lg" onClick={() => document.getElementById("logo")?.click()}>
                <ImageUp />
                {logoUrl ? t("administration.logo.replace") : t("administration.logo.choose")}
              </Button>
            </form>
            {logoUrl ? (
              <Button
                type="button"
                variant="ghost"
                size="lg"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const r = await removeLogo();
                    if (r?.error) toast.error(t(r.error));
                    else toast.success(t(r!.success!));
                  })
                }
              >
                <Trash2 />
                {t("administration.logo.remove")}
              </Button>
            ) : null}
          </div>
        )}
      </div>
      <p className="text-xs text-ink-muted">{t("administration.logo.hint")}</p>
    </div>
  );
}

export function GrantSupportForm() {
  const t = useTranslations();
  const [state, action] = useActionState(grantSupport, undefined);
  const [hours, setHours] = useState("24");
  return (
    <form action={action} className="grid gap-4">
      <FormMessage error={state?.error} success={state?.success} />
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium text-ink">{t("support.duration")}</legend>
        <div className="flex flex-wrap gap-2">
          {(["1", "24", "168"] as const).map((h) => (
            <label
              key={h}
              className="flex h-10 cursor-pointer items-center gap-2 rounded-md border border-line px-3 text-sm has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand-strong"
            >
              <input type="radio" name="hours" value={h} checked={hours === h} onChange={() => setHours(h)} className="accent-(--brand)" />
              {t(`support.durations.${h}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={t("support.reason")} htmlFor="reason" hint={t("support.reasonHint")}>
        <Input id="reason" name="reason" maxLength={200} className="h-10" />
      </Field>
      <div>
        <SubmitButton>{t("support.grant")}</SubmitButton>
      </div>
    </form>
  );
}

export function RevokeSupportButton({ grantId }: { grantId: string }) {
  const t = useTranslations();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="destructive"
      size="lg"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await revokeSupport(grantId);
          if (r?.error) toast.error(t(r.error));
          else toast.success(t(r!.success!));
        })
      }
    >
      <ShieldOff />
      {t("support.revoke")}
    </Button>
  );
}

export type PlanningRules = { restHours: number; maxDays: number; maxWeeklyHours: number; deviationPct: number };

/** Grenzwerte der Konfliktprüfung (E42, E77) */
export function PlanningRulesForm({ rules, readOnly }: { rules: PlanningRules; readOnly: boolean }) {
  const t = useTranslations("administration.planningRules");
  const tc = useTranslations();
  const [state, action] = useActionState(savePlanningRules, undefined);
  const fields = [
    { name: "restHours", label: t("restHours"), value: rules.restHours, mode: "decimal" as const },
    { name: "maxDays", label: t("maxDays"), value: rules.maxDays, mode: "numeric" as const },
    { name: "maxWeeklyHours", label: t("maxWeeklyHours"), value: rules.maxWeeklyHours, mode: "decimal" as const },
    { name: "deviationPct", label: t("deviationPct"), value: rules.deviationPct, mode: "numeric" as const, hint: t("deviationHint") },
  ];
  return (
    <form action={action} className="grid gap-4" data-testid="planning-rules">
      <FormMessage error={state?.error} success={state?.success} />
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <Field key={f.name} label={f.label} htmlFor={`rule-${f.name}`} hint={f.hint}>
            <Input
              id={`rule-${f.name}`}
              name={f.name}
              inputMode={f.mode}
              defaultValue={String(f.value)}
              required
              disabled={readOnly}
              className="h-10 w-28"
            />
          </Field>
        ))}
      </div>
      {readOnly ? null : (
        <div>
          <SubmitButton variant="outline">{tc("platform.detail.save")}</SubmitButton>
        </div>
      )}
    </form>
  );
}
