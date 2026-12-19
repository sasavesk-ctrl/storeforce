import { Suspense } from "react";
import { requireCompanyContext, requireUser } from "@/lib/auth/session";
import { logoUrl } from "@/lib/logo";
import { Toaster } from "@/components/ui/sonner";
import { SupportBanner } from "@/modules/support/support-banner";
import { AppSidebar, SidebarFrame, type Area } from "./app-sidebar";
import { MobileNav } from "./mobile-nav";
import { TopBar, TopBarFrame } from "./top-bar";

/*
 * App-Rahmen (Block 5): Seitenleiste, obere Leiste, Inhalt, Tab-Leiste.
 * Der Rahmen erscheint sofort; nur die Teile mit Benutzerdaten laden je in eigenem
 * <Suspense> nach. Jede Seite prüft ihre Berechtigung selbst, denn Layouts werden beim
 * Navigieren nicht neu gerendert.
 */

/** Welches Unternehmen angezeigt wird (eigenes oder per Support-Zugriff) */
async function companyView(area: Area) {
  if (area === "platform") {
    const user = await requireUser();
    return { user, companyName: null, logoPath: null };
  }
  const ctx = await requireCompanyContext();
  return { user: ctx.user, companyName: ctx.companyName, logoPath: ctx.logoPath };
}

async function Sidebar({ area }: { area: Area }) {
  const view = await companyView(area);
  return <AppSidebar area={area} companyName={view.companyName} logoUrl={await logoUrl(view.logoPath)} />;
}

async function Header({ area }: { area: Area }) {
  const { user, companyName } = await companyView(area);
  return (
    <TopBar
      user={{ fullName: user.fullName, email: user.email, isPlatformAdmin: user.isPlatformAdmin, companyName: user.companyName }}
      scopeCompany={companyName}
      area={area}
    />
  );
}

export function AppShell({ area, children }: { area: Area; children: React.ReactNode }) {
  return (
    <>
      <div className="flex min-h-dvh">
        <Suspense fallback={<SidebarFrame />}>
          <Sidebar area={area} />
        </Suspense>
        <div className="flex min-w-0 flex-1 flex-col">
          <Suspense fallback={null}>
            <SupportBanner area={area} />
          </Suspense>
          <Suspense fallback={<TopBarFrame />}>
            <Header area={area} />
          </Suspense>
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-28 md:px-6 md:pt-8 md:pb-10">{children}</main>
        </div>
        {/* usePathname() braucht bei dynamischen Routen (z. B. /plattform/mandanten/[id]) ein Suspense */}
        <Suspense fallback={null}>
          <MobileNav area={area} />
        </Suspense>
      </div>
      <Toaster position="top-center" />
    </>
  );
}
