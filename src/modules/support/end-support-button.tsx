"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { endSupport } from "@/modules/platform/actions";

export function EndSupportButton() {
  const t = useTranslations("support");
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => endSupport())}
      className="h-8 rounded-md bg-white/15 px-3 font-medium text-white hover:bg-white/25 disabled:opacity-60"
    >
      {t("end")}
    </button>
  );
}
