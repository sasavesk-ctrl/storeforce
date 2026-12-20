import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { ProfilePage } from "@/modules/profil/profile-page";

export const metadata: Metadata = { title: "Mein Profil" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProfilePage />
    </Suspense>
  );
}
