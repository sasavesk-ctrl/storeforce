import { Suspense } from "react";
import { requireModule, requirePlatformAdmin } from "@/lib/auth/session";
import { companyModules } from "@/modules/registry";
import { ModulePlaceholder } from "./module-placeholder";
import { PageSkeleton } from "./page-skeleton";

async function Guarded({ moduleId, area }: { moduleId: string; area: "company" | "platform" }) {
  // Berechtigung pro Seite prüfen (Modulrecht aus dem Register)
  if (area === "platform") await requirePlatformAdmin();
  else await requireModule(companyModules.find((m) => m.id === moduleId)?.permission ?? "settings.manage");
  return <ModulePlaceholder moduleId={moduleId} />;
}

/** Platzhalterseite eines Moduls mit Zugriffsprüfung. */
export function GuardedPlaceholder({ moduleId, area = "company" }: { moduleId: string; area?: "company" | "platform" }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guarded moduleId={moduleId} area={area} />
    </Suspense>
  );
}
