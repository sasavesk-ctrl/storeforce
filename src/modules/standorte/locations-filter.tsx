"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";

/** Suche und Status der Standortliste; die Werte stehen in der Adresse. */
export function LocationsFilter({ q, status }: { q: string; status: string }) {
  const t = useTranslations("locations.filter");
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} method="get" role="search" className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <label className="relative">
        <span className="sr-only">{t("search")}</span>
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-muted" />
        <Input name="q" defaultValue={q} placeholder={t("search")} className="h-10 pl-8" type="search" />
      </label>
      <NativeSelect name="status" defaultValue={status} onChange={() => form.current?.requestSubmit()} aria-label={t("status")} className="sm:w-48">
        <option value="aktiv">{t("statusActive")}</option>
        <option value="inaktiv">{t("statusInactive")}</option>
      </NativeSelect>
      <Button type="submit" variant="outline" size="lg">
        {t("apply")}
      </Button>
    </form>
  );
}
