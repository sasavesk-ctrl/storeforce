"use client";

import { useActionState, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Ban, CircleCheck, KeyRound, LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { renameCompany, renewTempPassword, setCompanyStatus, startSupport, type PlatformFormState } from "./actions";
import { TempPasswordReveal } from "./temp-password-reveal";

export function RenameCompanyForm({ id, name }: { id: string; name: string }) {
  const t = useTranslations("platform.detail");
  const [state, action] = useActionState(renameCompany, undefined);
  return (
    <form action={action} className="grid gap-3">
      <FormMessage error={state?.error} success={state?.success} />
      <input type="hidden" name="id" value={id} />
      <Field label={t("name")} htmlFor="name">
        <div className="flex gap-2">
          <Input id="name" name="name" defaultValue={name} required maxLength={200} className="h-10" />
          <SubmitButton variant="outline">{t("save")}</SubmitButton>
        </div>
      </Field>
    </form>
  );
}

/** Sperren / Freischalten mit Bestätigung */
export function CompanyStatusButton({ id, name, status }: { id: string; name: string; status: "active" | "suspended" }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const suspend = status === "active";

  function confirm() {
    startTransition(async () => {
      const result = await setCompanyStatus(id, suspend ? "suspended" : "active");
      setOpen(false);
      if (result.error) toast.error(t(result.error));
      else toast.success(t(result.success!));
    });
  }

  return (
    <>
      <Button variant={suspend ? "destructive" : "default"} size="lg" onClick={() => setOpen(true)}>
        {suspend ? <Ban /> : <CircleCheck />}
        {suspend ? t("platform.detail.suspend") : t("platform.detail.reactivate")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{suspend ? t("platform.detail.suspendTitle", { name }) : t("platform.detail.reactivateTitle", { name })}</DialogTitle>
            <DialogDescription>{suspend ? t("platform.detail.suspendText") : t("platform.detail.reactivateText")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" size="lg" />}>{t("common.cancel")}</DialogClose>
            <Button variant={suspend ? "destructive" : "default"} size="lg" disabled={pending} onClick={confirm}>
              {suspend ? t("platform.detail.suspendConfirm") : t("platform.detail.reactivateConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Neues temporäres Passwort, nur vor der ersten Anmeldung (E58) */
export function RenewTempPasswordButton({ companyId, profileId }: { companyId: string; profileId: string }) {
  const t = useTranslations();
  const [result, setResult] = useState<PlatformFormState>(undefined);
  const [pending, startTransition] = useTransition();

  return (
    <div className="grid gap-3">
      <div>
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => startTransition(async () => setResult(await renewTempPassword(companyId, profileId)))}
        >
          <KeyRound />
          {t("platform.detail.renew")}
        </Button>
      </div>
      <FormMessage error={result?.error} />
      {result?.tempPassword && result.email ? <TempPasswordReveal email={result.email} password={result.tempPassword} /> : null}
    </div>
  );
}

export function StartSupportButton({ companyId }: { companyId: string }) {
  const t = useTranslations();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="lg"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await startSupport(companyId);
          if (result?.error) toast.error(t(result.error));
        })
      }
    >
      <LifeBuoy />
      {t("support.start")}
    </Button>
  );
}
