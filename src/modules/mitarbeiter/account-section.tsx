"use client";

import { useActionState, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { KeyRound, Lock, LockOpen, Mail } from "lucide-react";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { NativeSelect } from "@/components/native-select";
import { StatusBadge } from "@/components/status-badge";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TempPasswordReveal } from "@/modules/platform/temp-password-reveal";
import { createAccount, issueTempPassword, resendInvite, setAccountActive, type EmployeeFormState } from "./actions";
import { ACCOUNT_TONE } from "./tones";
import type { AccountStatus } from "./people";

/** Weg zum ersten Login: temporäres Passwort (Standard, E18) oder Einladung per E-Mail */
function MethodChoice() {
  const t = useTranslations("employees.account");
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium text-ink">{t("method")}</legend>
      <label className="flex items-start gap-2 text-sm">
        <input type="radio" name="method" value="temp" defaultChecked className="mt-1" />
        <span>
          <span className="font-medium text-ink">{t("methodTemp")}</span>
          <span className="block text-ink-muted">{t("methodTempHint")}</span>
        </span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="radio" name="method" value="invite" className="mt-1" />
        <span>
          <span className="font-medium text-ink">{t("methodInvite")}</span>
          <span className="block text-ink-muted">{t("methodInviteHint")}</span>
        </span>
      </label>
    </fieldset>
  );
}

function Result({ state }: { state: EmployeeFormState }) {
  if (state?.tempPassword && state.email) return <TempPasswordReveal email={state.email} password={state.tempPassword} />;
  return <FormMessage error={state?.error} success={state?.success} values={{ email: state?.email ?? "" }} />;
}

/** Konto für einen Mitarbeiter erstellen */
function CreateAccountForm({
  employeeId,
  suggestedEmail,
  state,
  action,
}: {
  employeeId: string;
  suggestedEmail: string | null;
  state: EmployeeFormState;
  action: (formData: FormData) => void;
}) {
  const t = useTranslations("employees.account");
  return (
    <form action={action} className="grid gap-4" data-testid="create-account">
      <input type="hidden" name="employee" value={employeeId} />
      <p className="text-sm text-ink-muted">{t("noneYet")}</p>
      <FormMessage error={state?.error} />
      <Field label={t("email")} htmlFor="account-email" required hint={t("emailHint")}>
        <Input id="account-email" name="email" type="email" required defaultValue={state?.values?.email ?? suggestedEmail ?? ""} autoComplete="off" />
      </Field>
      <MethodChoice />
      <div>
        <SubmitButton>{t("create")}</SubmitButton>
      </div>
    </form>
  );
}

/** Konto ohne Mitarbeiter, mit Rolle (E67) */
export function CreateAccountOnlyForm({
  nodes,
  roleLabels,
}: {
  nodes: { value: string; label: string; kind: "root" | "unit" | "location"; roles: string[] }[];
  roleLabels: Record<string, string>;
}) {
  const t = useTranslations("employees");
  const [state, action] = useActionState(createAccount, undefined);
  const [chosen, setNode] = useState(state?.values?.node ?? nodes[0]?.value ?? "");
  const node = nodes.some((n) => n.value === chosen) ? chosen : (nodes[0]?.value ?? "");
  const roles = nodes.find((n) => n.value === node)?.roles ?? [];
  if (state?.success) return <Result state={state} />;
  return (
    <form action={action} className="grid gap-4" data-testid="create-account-only">
      <FormMessage error={state?.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("fields.firstName")} htmlFor="firstName" required>
          <Input id="firstName" name="firstName" required maxLength={100} defaultValue={state?.values?.firstName} autoComplete="off" />
        </Field>
        <Field label={t("fields.lastName")} htmlFor="lastName" required>
          <Input id="lastName" name="lastName" required maxLength={100} defaultValue={state?.values?.lastName} autoComplete="off" />
        </Field>
        <Field label={t("account.email")} htmlFor="account-email" required className="sm:col-span-2">
          <Input id="account-email" name="email" type="email" required defaultValue={state?.values?.email} autoComplete="off" />
        </Field>
        <Field label={t("roles.node")} htmlFor="node" required>
          <NativeSelect id="node" name="node" value={node} onChange={(e) => setNode(e.target.value)}>
            {nodes.map((n) => (
              <option key={n.value} value={n.value}>
                {n.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t("roles.role")} htmlFor="role" required>
          <NativeSelect id="role" name="role" key={node} defaultValue={roles[0]}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {roleLabels[r]}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <MethodChoice />
      <div>
        <SubmitButton>{t("account.create")}</SubmitButton>
      </div>
    </form>
  );
}

/**
 * Abschnitt „Benutzerkonto“ eines Mitarbeiters. Hält das Ergebnis (z. B. das einmal angezeigte
 * temporäre Passwort) selbst, damit es nach dem Neuladen der Seitendaten sichtbar bleibt.
 */
export function AccountSection({
  employeeId,
  suggestedEmail,
  account,
  canCreate,
  emptyText,
}: {
  employeeId: string | null;
  suggestedEmail: string | null;
  account: { profileId: string; email: string; status: AccountStatus; canManage: boolean; canLock: boolean } | null;
  canCreate: boolean;
  emptyText: string;
}) {
  const [state, action] = useActionState(createAccount, undefined);
  return (
    <div className="grid gap-4">
      {state?.success ? <Result state={state} /> : null}
      {account ? (
        <AccountPanel {...account} />
      ) : canCreate && employeeId && !state?.success ? (
        <CreateAccountForm employeeId={employeeId} suggestedEmail={suggestedEmail} state={state} action={action} />
      ) : !state?.success ? (
        <p className="text-sm text-ink-muted">{emptyText}</p>
      ) : null}
    </div>
  );
}

/** Konto verwalten: Status, neues temporäres Passwort, Einladung erneut, sperren (E23) */
function AccountPanel({
  profileId,
  email,
  status,
  canManage,
  canLock,
}: {
  profileId: string;
  email: string;
  status: AccountStatus;
  canManage: boolean;
  /** Ein über den Mitarbeiter gesperrtes Konto (Austritt, E69) lässt sich hier nicht entsperren */
  canLock: boolean;
}) {
  const t = useTranslations("employees");
  const tr = useTranslations();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<EmployeeFormState>(undefined);

  const run = (fn: () => Promise<EmployeeFormState>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    startTransition(async () => {
      const r = await fn();
      if (r?.error) toast.error(tr(r.error));
      else if (r?.tempPassword) setResult(r);
      else if (r?.success) toast.success(tr(r.success, { email: r.email ?? email }));
    });
  };

  return (
    <div className="grid gap-4" data-testid="account-panel">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-ink" data-testid="account-email">
          {email}
        </span>
        <StatusBadge tone={ACCOUNT_TONE[status]}>{t(`accountStatus.${status}`)}</StatusBadge>
      </div>
      {status === "locked" && !canLock ? <p className="text-sm text-ink-muted">{t("account.lockedByEmployee")}</p> : null}
      {result?.tempPassword && result.email ? <TempPasswordReveal email={result.email} password={result.tempPassword} /> : null}
      {canManage ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="lg" disabled={pending} onClick={() => run(() => issueTempPassword(profileId), t("account.tempConfirm"))}>
            <KeyRound />
            {t("account.issueTemp")}
          </Button>
          {status === "invited" ? (
            <Button variant="outline" size="lg" disabled={pending} onClick={() => run(() => resendInvite(profileId))}>
              <Mail />
              {t("account.resendInvite")}
            </Button>
          ) : null}
          {canLock ? (
            status === "locked" ? (
              <Button variant="outline" size="lg" disabled={pending} onClick={() => run(() => setAccountActive(profileId, true))}>
                <LockOpen />
                {t("account.unlock")}
              </Button>
            ) : (
              <Button variant="destructive" size="lg" disabled={pending} onClick={() => run(() => setAccountActive(profileId, false), t("account.lockConfirm"))}>
                <Lock />
                {t("account.lock")}
              </Button>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
