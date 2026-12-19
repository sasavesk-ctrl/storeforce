import { getTranslations } from "next-intl/server";
import { companyModules, moduleStage, platformModules } from "@/modules/registry";
import { PageHeader } from "./page-header";

/** Platzhalterseite für ein Modul, das in einer späteren Etappe kommt. */
export async function ModulePlaceholder({ moduleId }: { moduleId: string }) {
  const t = await getTranslations();
  const entry = [...companyModules, ...platformModules].find((m) => m.id === moduleId);
  if (!entry) throw new Error(`Unbekanntes Modul: ${moduleId}`);
  const Icon = entry.icon;
  return (
    <>
      <PageHeader title={t(`nav.${entry.labelKey}`)} description={t(`modules.${entry.labelKey}`)} />
      <div className="flex flex-col items-center gap-3 rounded-lg border border-line bg-surface-raised px-6 py-16 text-center shadow-raised">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-strong">
          <Icon className="size-6" strokeWidth={1.75} />
        </span>
        <p className="font-semibold text-ink">{t("placeholder.comingIn", { stage: moduleStage[moduleId] })}</p>
        <p className="max-w-sm text-sm text-ink-muted">{t("placeholder.note")}</p>
      </div>
    </>
  );
}
