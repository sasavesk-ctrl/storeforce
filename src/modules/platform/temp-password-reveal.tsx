"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Zeigt ein temporäres Passwort genau einmal an (E18). */
export function TempPasswordReveal({ email, password }: { email: string; password: string }) {
  const t = useTranslations("platform.tempPassword");
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(password);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="grid gap-3 rounded-lg border border-warning bg-warning-soft p-4">
      <div className="flex items-start gap-2">
        <KeyRound className="mt-0.5 size-4 shrink-0 text-warning" />
        <p className="text-sm text-ink">{t("intro", { email })}</p>
      </div>
      <div className="flex items-center gap-2">
        <code data-testid="temp-password" className="flex-1 rounded-md border border-line bg-surface-raised px-3 py-2 font-mono text-base tracking-wide text-ink">
          {password}
        </code>
        <Button type="button" variant="outline" size="lg" onClick={copy} aria-label={t("copy")}>
          {copied ? <Check /> : <Copy />}
          {copied ? t("copied") : t("copy")}
        </Button>
      </div>
      <p className="text-xs text-ink-muted">{t("note")}</p>
    </div>
  );
}
