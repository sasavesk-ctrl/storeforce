"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { requestPasswordReset } from "./actions";

export function ForgotPasswordForm() {
  const t = useTranslations("auth.forgot");
  const tl = useTranslations("auth.login");
  const [state, action] = useActionState(requestPasswordReset, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <FormMessage error={state?.error} success={state?.success} />
      {state?.success ? null : (
        <>
          <div className="grid gap-1.5">
            <Label htmlFor="email">{tl("email")}</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required autoFocus defaultValue={state?.email} className="h-10" />
          </div>
          <SubmitButton className="mt-2 h-10 w-full">{t("submit")}</SubmitButton>
        </>
      )}
      <Link href="/login" className="text-center text-sm text-primary hover:underline">
        {t("backToLogin")}
      </Link>
    </form>
  );
}
