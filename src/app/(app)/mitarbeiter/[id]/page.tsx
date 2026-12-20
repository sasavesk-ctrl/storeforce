import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PersonPage } from "@/modules/mitarbeiter/person-page";

export const metadata: Metadata = { title: "Mitarbeiter" };

async function Content({ params, searchParams }: PageProps<"/mitarbeiter/[id]">) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  return <PersonPage id={id} created={search.neu === "1"} />;
}

export default function Page(props: PageProps<"/mitarbeiter/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
