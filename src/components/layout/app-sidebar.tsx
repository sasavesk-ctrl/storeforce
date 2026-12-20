"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { companyModules, isActive, platformModules, type ModuleEntry } from "@/modules/registry";
import { Brand } from "./brand";

const STORAGE_KEY = "sf.sidebar.collapsed";

export type Area = "company" | "platform";

function NavLink({ item, collapsed }: { item: ModuleEntry; collapsed: boolean }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? t(item.labelKey) : undefined}
      className={cn(
        "flex h-9 items-center gap-3 rounded-md px-2.5 text-sm font-medium transition-colors",
        active ? "bg-brand-soft text-brand-strong" : "text-ink-muted hover:bg-surface-sunken hover:text-ink",
        collapsed && "justify-center px-0",
      )}
    >
      <Icon className="size-5 shrink-0" strokeWidth={1.75} />
      {collapsed ? <span className="sr-only">{t(item.labelKey)}</span> : t(item.labelKey)}
    </Link>
  );
}

/** Seitenleiste für Desktop und Tablet (Block 5, E30). Einklappbar auf Symbole. */
export function AppSidebar({
  area,
  allowed,
  companyName,
  logoUrl,
}: {
  area: Area;
  /** Module, die der Benutzer sehen darf (serverseitig bestimmt) */
  allowed: string[];
  companyName?: string | null;
  logoUrl?: string | null;
}) {
  const t = useTranslations("nav");
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    // Einstellung aus dem Browser übernehmen (nach dem ersten Rendern, ohne Hydration-Konflikt)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
  }, []);

  function toggle() {
    setCollapsed((c) => {
      localStorage.setItem(STORAGE_KEY, c ? "0" : "1");
      return !c;
    });
  }

  const modules = (area === "platform" ? platformModules : companyModules).filter((m) => allowed.includes(m.id));
  const main = modules.filter((m) => m.group === "main");
  const manage = modules.filter((m) => m.group === "manage");

  return (
    <aside
      data-collapsed={collapsed ? "" : undefined}
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface-raised transition-[width] duration-150 md:flex",
        collapsed ? "w-16" : "w-60",
      )}
    >
      <div className={cn("flex h-14 items-center border-b border-line", collapsed ? "justify-center" : "px-4")}>
        <Link href="/" aria-label="storeforce">
          <Brand collapsed={collapsed} />
        </Link>
      </div>

      {/* Kundenlogo (E48), sonst der Firmenname */}
      {area === "company" && companyName && !collapsed ? (
        <div className="border-b border-line px-4 py-3">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt={companyName} className="h-9 max-w-full object-contain object-left" />
          ) : (
            <span className="block truncate text-sm font-semibold text-ink">{companyName}</span>
          )}
        </div>
      ) : null}
      {area === "platform" && !collapsed ? (
        <div className="border-b border-line px-4 py-3">
          <span className="block text-xs font-semibold tracking-wide text-ink-muted uppercase">{t("platformArea")}</span>
        </div>
      ) : null}

      <nav aria-label={t("main")} className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {main.map((item) => (
          <NavLink key={item.id} item={item} collapsed={collapsed} />
        ))}
        {manage.length > 0 ? (
          <>
            <div className={cn("mt-4 mb-1 px-2.5 text-xs font-semibold text-ink-muted", collapsed && "sr-only")}>
              {t("manage")}
            </div>
            {manage.map((item) => (
              <NavLink key={item.id} item={item} collapsed={collapsed} />
            ))}
          </>
        ) : null}
      </nav>

      <div className="border-t border-line p-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? t("expand") : t("collapse")}
          className={cn(
            "flex h-9 w-full items-center gap-3 rounded-md px-2.5 text-sm text-ink-muted hover:bg-surface-sunken hover:text-ink",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? <PanelLeftOpen className="size-5" strokeWidth={1.75} /> : <PanelLeftClose className="size-5" strokeWidth={1.75} />}
          {collapsed ? null : t("collapse")}
        </button>
      </div>
    </aside>
  );
}

/** Platzhalter, solange die Seitenleiste lädt. */
export function SidebarFrame() {
  return <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-line bg-surface-raised md:block" />;
}
