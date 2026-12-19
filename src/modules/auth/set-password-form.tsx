"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { setNewPassword } from "./actions";

export function SetPasswordForm({ email, min }: { email: string; min: number }) {
  const t = useTranslations("auth.setPassword");
  const [state, action] = useActionState(setNewPassword, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <FormMessage error={state?.error} values={{ min }} />
      {/* Hilft Passwort-Managern, das neue Passwort dem richtigen Konto zuzuordnen */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <div className="grid gap-1.5">
        <Label htmlFor="password">{t("newPassword")}</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={min} required autoFocus className="h-10" />
        <p className="text-xs text-muted-foreground">{t("hint", { min })}</p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="confirm">{t("confirm")}</Label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={min} required className="h-10" />
      </div>
      <SubmitButton className="mt-2 h-10 w-full">{t("submit")}</SubmitButton>
    </form>
  );
}
