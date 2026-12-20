import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PlanningPage } from "@/modules/planung/planning-page";

export const metadata: Metadata = { title: "Einsatzplanung" };

export default function Page(props: PageProps<"/planung">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PlanningPage searchParams={props.searchParams as Promise<{ filiale?: string; woche?: string; tag?: string }>} />
    </Suspense>
  );
}
