import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { TemplatesPage } from "@/modules/planung/templates-page";

export const metadata: Metadata = { title: "Schichtvorlagen" };

export default function Page({ searchParams }: PageProps<"/planung/vorlagen">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TemplatesPage searchParams={searchParams as Promise<{ filiale?: string }>} />
    </Suspense>
  );
}
