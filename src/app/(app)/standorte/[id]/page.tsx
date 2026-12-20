import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { LocationPage } from "@/modules/standorte/location-page";

export const metadata: Metadata = { title: "Verkaufsstandort" };

async function Content({ params, searchParams }: PageProps<"/standorte/[id]">) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  return <LocationPage id={id} year={typeof search.jahr === "string" ? search.jahr : undefined} />;
}

export default function Page(props: PageProps<"/standorte/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
