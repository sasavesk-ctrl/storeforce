import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { CreateCompanyDialog } from "@/modules/platform/create-company-dialog";
import { CompanyList } from "@/modules/platform/company-list";

export const metadata: Metadata = { title: "Mandanten" };

export default async function PlatformHome({ searchParams }: PageProps<"/plattform">) {
  const t = await getTranslations("platform.list");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} actions={<CreateCompanyDialog />} />
      <Suspense fallback={<PageSkeleton />}>
        <CompanyList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
