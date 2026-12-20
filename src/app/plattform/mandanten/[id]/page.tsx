import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { CompanyDetail } from "@/modules/platform/company-detail";

export const metadata: Metadata = { title: "Mandant" };

export default function CompanyPage({ params }: PageProps<"/plattform/mandanten/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CompanyDetail params={params} />
    </Suspense>
  );
}
