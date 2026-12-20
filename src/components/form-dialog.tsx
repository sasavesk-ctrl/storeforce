"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { cn } from "@/lib/utils";
export type DialogFormState = { error?: string; success?: string } | undefined;
type Action = (prev: DialogFormState, formData: FormData) => Promise<DialogFormState>;

/** Dialog mit Formular: schliesst nach Erfolg und meldet es per Hinweis. */
export function FormDialog({
  trigger,
  title,
  description,
  submit,
  action,
  children,
  variant = "outline",
  size = "lg",
  wide,
}: {
  trigger: React.ReactNode;
  title: string;
  description?: string;
  submit: string;
  action: Action;
  children: React.ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setFormKey((k) => k + 1);
      }}
    >
      <DialogTrigger render={<Button variant={variant} size={size} />}>{trigger}</DialogTrigger>
      <DialogContent className={cn("max-h-[calc(100dvh-2rem)] overflow-y-auto", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}>
        <DialogForm key={formKey} title={title} description={description} submit={submit} action={action} onDone={() => setOpen(false)}>
          {children}
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}

function DialogForm({
  title,
  description,
  submit,
  action,
  onDone,
  children,
}: {
  title: string;
  description?: string;
  submit: string;
  action: Action;
  onDone: () => void;
  children: React.ReactNode;
}) {
  const t = useTranslations();
  const [state, formAction] = useActionState(action, undefined);
  useEffect(() => {
    if (state?.success) {
      toast.success(t(state.success));
      onDone();
    }
  }, [state, t, onDone]);
  return (
    <form action={formAction} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : null}
      </DialogHeader>
      <FormMessage error={state?.error} />
      {children}
      <DialogFooter>
        <SubmitButton>{submit}</SubmitButton>
      </DialogFooter>
    </form>
  );
}
