import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PeoplePage } from "@/modules/mitarbeiter/people-page";

export const metadata: Metadata = { title: "Mitarbeiter" };

export default function Page({ searchParams }: PageProps<"/mitarbeiter">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PeoplePage searchParams={searchParams as Promise<{ q?: string; art?: string; status?: string }>} />
    </Suspense>
  );
}
