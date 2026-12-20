import type { Metadata } from "next";
import { GuardedPlaceholder } from "@/components/layout/guarded-placeholder";

export const metadata: Metadata = { title: "Verkaufsstandorte" };

export default function Page() {
  return <GuardedPlaceholder moduleId="standorte" />;
}
