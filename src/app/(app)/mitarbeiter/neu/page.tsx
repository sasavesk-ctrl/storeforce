import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { NewEmployeePage } from "@/modules/mitarbeiter/new-pages";

export const metadata: Metadata = { title: "Mitarbeiter erfassen" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewEmployeePage />
    </Suspense>
  );
}
