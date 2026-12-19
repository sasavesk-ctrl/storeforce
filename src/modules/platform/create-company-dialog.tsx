"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { createCompany } from "./actions";
import { TempPasswordReveal } from "./temp-password-reveal";

export function CreateCompanyDialog() {
  const t = useTranslations("platform.create");
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setFormKey((k) => k + 1); // beim Schliessen zurücksetzen (Passwort verschwindet)
      }}
    >
      <DialogTrigger render={<Button size="lg" />}>
        <Plus />
        {t("open")}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <CreateCompanyForm key={formKey} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function CreateCompanyForm({ onClose }: { onClose: () => void }) {
  const t = useTranslations("platform.create");
  const [state, action] = useActionState(createCompany, undefined);

  if (state?.tempPassword && state.email) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{t("doneTitle")}</DialogTitle>
          <DialogDescription>{t("doneDescription")}</DialogDescription>
        </DialogHeader>
        <TempPasswordReveal email={state.email} password={state.tempPassword} />
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={onClose}>
            {t("close")}
          </Button>
          <Button size="lg" nativeButton={false} render={<Link href={`/plattform/mandanten/${state.companyId}`} />}>
            {t("toCompany")}
          </Button>
        </DialogFooter>
      </>
    );
  }

  const v = state?.values;
  return (
    <form action={action} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("description")}</DialogDescription>
      </DialogHeader>
      <FormMessage error={state?.error} />
      <Field label={t("companyName")} htmlFor="companyName" required>
        <Input id="companyName" name="companyName" required maxLength={200} defaultValue={v?.companyName} className="h-10" autoFocus />
      </Field>
      <p className="text-sm font-semibold text-ink">{t("firstAdmin")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("firstName")} htmlFor="firstName" required>
          <Input id="firstName" name="firstName" required maxLength={100} defaultValue={v?.firstName} className="h-10" />
        </Field>
        <Field label={t("lastName")} htmlFor="lastName" required>
          <Input id="lastName" name="lastName" required maxLength={100} defaultValue={v?.lastName} className="h-10" />
        </Field>
      </div>
      <Field label={t("email")} htmlFor="adminEmail" required hint={t("emailHint")}>
        <Input id="adminEmail" name="email" type="email" required defaultValue={v?.email} className="h-10" />
      </Field>
      <DialogFooter>
        <SubmitButton>{t("submit")}</SubmitButton>
      </DialogFooter>
    </form>
  );
}
