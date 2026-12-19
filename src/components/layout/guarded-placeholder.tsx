import { Suspense } from "react";
import { requireCompanyContext, requirePlatformAdmin } from "@/lib/auth/session";
import { ModulePlaceholder } from "./module-placeholder";
import { PageSkeleton } from "./page-skeleton";

async function Guarded({ moduleId, area }: { moduleId: string; area: "company" | "platform" }) {
  // Berechtigung pro Seite prüfen (feinere Rechte pro Modul ab Etappe 2)
  if (area === "platform") await requirePlatformAdmin();
  else await requireCompanyContext();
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
