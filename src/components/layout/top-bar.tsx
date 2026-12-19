import { getTranslations } from "next-intl/server";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { Brand } from "./brand";
import { UserMenu, type UserSummary } from "./user-menu";

/**
 * Obere Leiste: Bereichswähler (Platzhalter bis Etappe 2, E11) und Benutzer-Menü.
 * Auf dem Smartphone zusätzlich die Marke, weil dort die Seitenleiste fehlt.
 */
export async function TopBar({ user, scopeCompany, area }: { user: UserSummary; scopeCompany: string | null; area: "company" | "platform" }) {
  const t = await getTranslations("topBar");
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-surface-raised px-4 md:px-6">
      <span className="md:hidden">
        <Brand />
      </span>
      {area === "platform" ? (
        <span className="hidden items-center gap-2 text-sm font-medium text-ink-muted md:flex">
          <ShieldCheck className="size-4 text-brand" strokeWidth={1.75} />
          {t("platform")}
        </span>
      ) : (
        <button
          type="button"
          disabled
          title={t("scopeSoon")}
          className="hidden h-9 items-center gap-2 rounded-md border border-line px-3 text-sm font-medium text-ink disabled:cursor-default md:flex"
        >
          {t("scopeAll", { company: scopeCompany ?? "" })}
          <ChevronDown className="size-4 text-ink-muted" />
        </button>
      )}
      <div className="ml-auto">
        <UserMenu user={user} />
      </div>
    </header>
  );
}

export function TopBarFrame() {
  return <div className="sticky top-0 z-30 h-14 border-b border-line bg-surface-raised" />;
}
