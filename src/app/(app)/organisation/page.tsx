import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { OrganisationPage } from "@/modules/organisation/organisation-page";

export const metadata: Metadata = { title: "Organisation" };

export default function Page({ searchParams }: PageProps<"/organisation">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrganisationPage searchParams={searchParams as Promise<{ knoten?: string; inaktiv?: string }>} />
    </Suspense>
  );
}
