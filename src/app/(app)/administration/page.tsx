import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { AdministrationPage } from "@/modules/administration/administration-page";

export const metadata: Metadata = { title: "Administration" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdministrationPage />
    </Suspense>
  );
}
