import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Eye } from "lucide-react";
import { getSessionState } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { EndSupportButton } from "./end-support-button";

/** Deutliches Banner während eines Support-Zugriffs (Block 5, E55). */
export async function SupportBanner({ area }: { area: "company" | "platform" }) {
  const state = await getSessionState();
  if (state.kind !== "ok" || !state.user.support) return null;
  const { support } = state.user;
  const t = await getTranslations("support");
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-warning px-4 py-2 text-sm text-white md:px-6">
      <Eye className="size-4 shrink-0" />
      <span className="font-medium">{t("banner", { company: support.companyName, until: formatDateTime(support.until) })}</span>
      <span className="ml-auto flex items-center gap-2">
        {area === "platform" ? (
          <Link href="/dashboard" className="rounded-md px-2 py-1 font-medium underline-offset-2 hover:underline">
            {t("openCompany")}
          </Link>
        ) : null}
        <EndSupportButton />
      </span>
    </div>
  );
}
