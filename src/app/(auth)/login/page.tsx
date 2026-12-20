import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthHeading } from "@/modules/auth/auth-heading";
import { LoginForm } from "@/modules/auth/login-form";

export const metadata: Metadata = { title: "Anmelden" };

const NOTICES: Record<string, string> = {
  gesperrt: "auth.login.deactivated",
  "kein-profil": "auth.login.noProfile",
  abgemeldet: "auth.login.signedOut",
  "link-ungueltig": "auth.login.linkInvalid",
};

async function LoginFormWithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const grund = typeof params.grund === "string" ? params.grund : undefined;
  const weiter = typeof params.weiter === "string" ? params.weiter : undefined;
  return <LoginForm next={weiter} notice={grund ? NOTICES[grund] : undefined} />;
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const t = await getTranslations("auth.login");
  return (
    <>
      <AuthHeading title={t("title")} description={t("description")} />
      <Suspense fallback={<LoginForm />}>
        <LoginFormWithParams searchParams={searchParams} />
      </Suspense>
    </>
  );
}
