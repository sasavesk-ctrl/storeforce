import type { Metadata } from "next";
import { GuardedPlaceholder } from "@/components/layout/guarded-placeholder";

export const metadata: Metadata = { title: "Organisation" };

export default function Page() {
  return <GuardedPlaceholder moduleId="organisation" />;
}
