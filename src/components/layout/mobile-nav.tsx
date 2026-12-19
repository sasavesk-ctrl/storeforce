"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Ellipsis } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { companyModules, isActive, platformModules } from "@/modules/registry";
import type { Area } from "./app-sidebar";

const tabClass = "flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium";

/** Tab-Leiste unten auf dem Smartphone (Block 5, E30): max. 4 Einträge + „Mehr“. */
export function MobileNav({ area, allowed }: { area: Area; allowed: string[] }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  const modules = (area === "platform" ? platformModules : companyModules).filter((m) => allowed.includes(m.id));
  const tabs = modules.filter((m) => m.mobile).slice(0, 4);
  const more = modules.filter((m) => !tabs.includes(m));
  const moreActive = more.some((m) => isActive(pathname, m.href));

  return (
    <nav
      aria-label={t("main")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface-raised pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length + (more.length ? 1 : 0)}, minmax(0, 1fr))` }}>
        {tabs.map(({ id, href, labelKey, shortLabelKey, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={id}>
              <Link href={href} aria-current={active ? "page" : undefined} aria-label={t(labelKey)} className={cn(tabClass, active ? "text-brand" : "text-ink-muted")}>
                <Icon className="size-6" strokeWidth={1.75} />
                <span className="max-w-full truncate px-1">{t(shortLabelKey ?? labelKey)}</span>
              </Link>
            </li>
          );
        })}
        {more.length ? (
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={cn(tabClass, "w-full", moreActive ? "text-brand" : "text-ink-muted")}
            >
              <Ellipsis className="size-6" strokeWidth={1.75} />
              {t("more")}
            </button>
          </li>
        ) : null}
      </ul>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <SheetHeader>
            <SheetTitle>{t("more")}</SheetTitle>
          </SheetHeader>
          <ul className="flex flex-col gap-1 px-4">
            {more.map(({ id, href, labelKey, icon: Icon }) => (
              <li key={id}>
                <Link
                  href={href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex h-12 items-center gap-3 rounded-md px-3 text-base font-medium",
                    isActive(pathname, href) ? "bg-brand-soft text-brand-strong" : "text-ink hover:bg-surface-sunken",
                  )}
                >
                  <Icon className="size-5" strokeWidth={1.75} />
                  {t(labelKey)}
                </Link>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
