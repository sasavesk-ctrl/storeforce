import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/session";
import { AuthHeading } from "@/modules/auth/auth-heading";
import { SetPasswordForm } from "@/modules/auth/set-password-form";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";

export const metadata: Metadata = { title: "Neues Passwort" };

async function SetPassword() {
  const [user, t] = await Promise.all([requireUser({ allowPasswordChange: true }), getTranslations("auth.setPassword")]);
  return (
    <>
      <AuthHeading title={t("title")} description={user.mustChangePassword ? t("firstLogin") : t("description")} />
      <SetPasswordForm email={user.email} min={MIN_PASSWORD_LENGTH} />
      <p className="mt-4 text-center text-sm">
        <Link href="/abmelden" prefetch={false} className="text-ink-muted hover:text-ink hover:underline">
          {t("signOut")}
        </Link>
      </p>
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
