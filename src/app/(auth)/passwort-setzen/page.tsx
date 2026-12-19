import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/session";
import { AuthHeading } from "@/modules/auth/auth-heading";
import { SetPasswordForm } from "@/modules/auth/set-password-form";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";

export const metadata: Metadata = { title: "Neues Passwort" };

async function SetPassword() {
  const [user, t] = await Promise.all([requireUser(), getTranslations("auth.setPassword")]);
  return (
    <>
      <AuthHeading title={t("title")} description={t("description")} />
      <SetPasswordForm email={user.email} min={MIN_PASSWORD_LENGTH} />
    </>
  );
}

/** Ziel des Links aus der E-Mail „Passwort vergessen“ (der Link meldet den Benutzer an). */
export default function SetPasswordPage() {
  return (
    <Suspense fallback={<div className="h-72" />}>
      <SetPassword />
    </Suspense>
  );
}
