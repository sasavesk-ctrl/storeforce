"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { signIn } from "./actions";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const t = useTranslations("auth.login");
  const [state, action] = useActionState(signIn, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      {state?.error ? (
        <FormMessage error={state.error} />
      ) : notice ? (
        <FormMessage
          error={notice === "auth.login.signedOut" || notice === "auth.login.passwordChanged" ? undefined : notice}
          success={notice === "auth.login.signedOut" || notice === "auth.login.passwordChanged" ? notice : undefined}
        />
      ) : null}
      {next ? <input type="hidden" name="weiter" value={next} /> : null}
      <div className="grid gap-1.5">
        <Label htmlFor="email">{t("email")}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          defaultValue={state?.email}
          className="h-10"
        />
      </div>
      <div className="grid gap-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">{t("password")}</Label>
          <Link href="/passwort-vergessen" className="text-sm text-primary hover:underline">
            {t("forgot")}
          </Link>
        </div>
        <Input id="password" name="password" type="password" autoComplete="current-password" required className="h-10" />
      </div>
      <SubmitButton className="mt-2 h-10 w-full">{t("submit")}</SubmitButton>
    </form>
  );
}
