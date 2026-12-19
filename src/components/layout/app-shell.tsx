import { Suspense } from "react";
import { requireUser } from "@/lib/auth/session";
import { Toaster } from "@/components/ui/sonner";
import { AppSidebar, SidebarFrame, type Area } from "./app-sidebar";
import { MobileNav } from "./mobile-nav";
import { TopBar, TopBarFrame } from "./top-bar";

/*
 * App-Rahmen (Block 5): Seitenleiste, obere Leiste, Inhalt, Tab-Leiste.
 * Der Rahmen erscheint sofort; nur die Teile mit Benutzerdaten laden je in eigenem
 * <Suspense> nach. Jede Seite prüft ihre Berechtigung selbst, denn Layouts werden beim
 * Navigieren nicht neu gerendert.
 */

async function summary() {
  const user = await requireUser();
  return { fullName: user.fullName, email: user.email, isPlatformAdmin: user.isPlatformAdmin, companyName: user.companyName };
}

async function Sidebar({ area }: { area: Area }) {
  const user = await summary();
  return <AppSidebar area={area} companyName={user.companyName} />;
}

async function Header() {
  return <TopBar user={await summary()} />;
}

export function AppShell({ area, children }: { area: Area; children: React.ReactNode }) {
  return (
    <>
      <div className="flex min-h-dvh">
        <Suspense fallback={<SidebarFrame />}>
          <Sidebar area={area} />
        </Suspense>
        <div className="flex min-w-0 flex-1 flex-col">
          <Suspense fallback={<TopBarFrame />}>
            <Header />
          </Suspense>
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-28 md:px-6 md:pt-8 md:pb-10">{children}</main>
        </div>
        <MobileNav area={area} />
      </div>
      <Toaster position="top-center" />
    </>
  );
}
