"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";

/** Suche und Filter der Personenliste; die Werte stehen in der Adresse (teilbar, Zurück-Taste). */
export function PeopleFilter({ q, art, status }: { q: string; art: string; status: string }) {
  const t = useTranslations("employees.filter");
  const form = useRef<HTMLFormElement>(null);
  const submit = () => form.current?.requestSubmit();
  return (
    <form ref={form} method="get" role="search" className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
      <label className="relative">
        <span className="sr-only">{t("search")}</span>
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-muted" />
        <Input name="q" defaultValue={q} placeholder={t("search")} className="h-10 pl-8" type="search" />
      </label>
      <NativeSelect name="art" defaultValue={art} onChange={submit} aria-label={t("art")} className="sm:w-44">
        <option value="alle">{t("artAll")}</option>
        <option value="mitarbeiter">{t("artEmployees")}</option>
        <option value="konto">{t("artAccounts")}</option>
      </NativeSelect>
      <NativeSelect name="status" defaultValue={status} onChange={submit} aria-label={t("status")} className="sm:w-48">
        <option value="aktiv">{t("statusActive")}</option>
        <option value="inaktiv">{t("statusInactive")}</option>
      </NativeSelect>
      <Button type="submit" variant="outline" size="lg">
        {t("apply")}
      </Button>
    </form>
  );
}
