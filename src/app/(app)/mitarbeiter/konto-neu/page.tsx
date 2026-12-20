import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { NewAccountOnlyPage } from "@/modules/mitarbeiter/new-pages";

export const metadata: Metadata = { title: "Konto ohne Mitarbeiter" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewAccountOnlyPage />
    </Suspense>
  );
}
