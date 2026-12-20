import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { LocationsPage } from "@/modules/standorte/locations-page";

export const metadata: Metadata = { title: "Verkaufsstandorte" };

export default function Page({ searchParams }: PageProps<"/standorte">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LocationsPage searchParams={searchParams as Promise<{ q?: string; status?: string }>} />
    </Suspense>
  );
}
