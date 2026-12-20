"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { changeOwnPassword } from "./actions";

export function ChangePasswordForm({ email, min }: { email: string; min: number }) {
  const t = useTranslations("profile.password");
  const [state, action] = useActionState(changeOwnPassword, undefined);
  return (
    <form action={action} className="grid max-w-md gap-4" key={state?.success ? "done" : "form"} data-testid="change-password">
      <FormMessage error={state?.error} success={state?.success} values={{ min }} />
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <Field label={t("current")} htmlFor="current" required>
        <Input id="current" name="current" type="password" autoComplete="current-password" required />
      </Field>
      <Field label={t("new")} htmlFor="password" required hint={t("hint", { min })}>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={min} required />
      </Field>
      <Field label={t("confirm")} htmlFor="confirm" required>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={min} required />
      </Field>
      <div>
        <SubmitButton>{t("submit")}</SubmitButton>
      </div>
    </form>
  );
}
