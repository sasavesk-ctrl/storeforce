"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { UserCheck, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setEmployeeActive } from "./actions";

/** Mitarbeiter deaktivieren oder reaktivieren (nie löschen). Mit Konto endet auch der Login (E69). */
export function EmployeeStatusButton({ employeeId, active, hasAccount }: { employeeId: string; active: boolean; hasAccount: boolean }) {
  const t = useTranslations();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant={active ? "destructive" : "outline"}
      size="lg"
      disabled={pending}
      onClick={() => {
        if (active && !window.confirm(t(hasAccount ? "employees.detail.deactivateConfirmAccount" : "employees.detail.deactivateConfirm"))) return;
        startTransition(async () => {
          const r = await setEmployeeActive(employeeId, !active);
          if (r?.error) toast.error(t(r.error));
          else if (r?.success) toast.success(t(r.success));
        });
      }}
    >
      {active ? <UserX /> : <UserCheck />}
      {active ? t("employees.detail.deactivate") : t("employees.detail.reactivate")}
    </Button>
  );
}
