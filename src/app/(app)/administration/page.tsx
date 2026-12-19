import type { Metadata } from "next";
import { GuardedPlaceholder } from "@/components/layout/guarded-placeholder";

export const metadata: Metadata = { title: "Administration" };

export default function Page() {
  return <GuardedPlaceholder moduleId="administration" />;
}
