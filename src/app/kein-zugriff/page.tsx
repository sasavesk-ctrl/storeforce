import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Kein Zugriff" };

export default async function NoAccess() {
  const t = await getTranslations("noAccess");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-surface-sunken text-ink-muted">
        <ShieldOff className="size-5" />
      </span>
      <h1 className="text-xl font-semibold">{t("title")}</h1>
      <p className="max-w-sm text-sm text-ink-muted">{t("description")}</p>
      <Button size="lg" className="mt-2" nativeButton={false} render={<Link href="/" />}>
        {t("home")}
      </Button>
    </main>
  );
}
