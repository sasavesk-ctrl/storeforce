import { getTranslations } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import { Brand } from "./brand";
import { UserMenu, type UserSummary } from "./user-menu";

/**
 * Obere Leiste: Bereichswähler (Block 5, E11) und Benutzer-Menü.
 * Auf dem Smartphone zusätzlich die Marke, weil dort die Seitenleiste fehlt.
 */
export async function TopBar({ user, scope, area }: { user: UserSummary; scope: React.ReactNode; area: "company" | "platform" }) {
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
        <div className="flex min-w-0 items-center">{scope}</div>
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
