import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { requireCompanyContext, requireUser } from "@/lib/auth/session";
import { canSeeModule } from "@/lib/auth/roles";
import { logoUrl } from "@/lib/logo";
import { Toaster } from "@/components/ui/sonner";
import { companyModules, platformModules } from "@/modules/registry";
import { scopeOptions, selectedScope } from "@/modules/scope/scope";
import { ScopePicker } from "@/modules/scope/scope-picker";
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
    return { user, companyName: null, logoPath: null, modules: platformModules.map((m) => m.id) };
  }
  const ctx = await requireCompanyContext();
  // Module ohne Recht werden ausgeblendet (Block 5); jede Seite prüft zusätzlich selbst.
  const modules = companyModules.filter((m) => canSeeModule(m.permission, ctx.assignments, ctx.readOnly)).map((m) => m.id);
  return { user: ctx.user, companyName: ctx.companyName, logoPath: ctx.logoPath, modules, assignments: ctx.assignments };
}

/** Bereichswähler: eigene Knoten; die Wurzel heisst „<Firma> · ganzes Unternehmen“. */
async function Scope({ companyName, view }: { companyName: string; view: Awaited<ReturnType<typeof companyView>> }) {
  const t = await getTranslations("topBar");
  const options = scopeOptions(view.assignments ?? []);
  const root = { nodeId: "root", kind: "root" as const, name: companyName, path: "" };
  const list = options.length ? options : [root];
  const selected = selectedScope(list, view.user.scopeNodeId);
  const labels = Object.fromEntries(
    list.map((o) => [o.nodeId, o.kind === "root" ? t("scopeAll", { company: companyName }) : o.name]),
  );
  return <ScopePicker options={list} selected={selected?.nodeId ?? "root"} labels={labels} />;
}

async function Sidebar({ area }: { area: Area }) {
  const view = await companyView(area);
  return <AppSidebar area={area} allowed={view.modules} companyName={view.companyName} logoUrl={await logoUrl(view.logoPath)} />;
}

async function Header({ area }: { area: Area }) {
  const view = await companyView(area);
  const { user, companyName } = view;
  return (
    <TopBar
      user={{ fullName: user.fullName, email: user.email, isPlatformAdmin: user.isPlatformAdmin, companyName: user.companyName }}
      scope={area === "company" ? <Scope companyName={companyName ?? ""} view={view} /> : null}
      area={area}
    />
  );
}

async function MobileTabs({ area }: { area: Area }) {
  const view = await companyView(area);
  return <MobileNav area={area} allowed={view.modules} />;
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
          <MobileTabs area={area} />
        </Suspense>
      </div>
      <Toaster position="top-center" />
    </>
  );
}
