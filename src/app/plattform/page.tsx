import type { Metadata } from "next";
import { GuardedPlaceholder } from "@/components/layout/guarded-placeholder";

export const metadata: Metadata = { title: "Mandanten" };

export default function Page() {
  return <GuardedPlaceholder moduleId="mandanten" area="platform" />;
}
