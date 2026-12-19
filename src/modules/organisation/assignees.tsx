"use client";

import { useActionState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import type { NodeKind } from "@/lib/auth/roles";
import { assignRole, revokeRole } from "./actions";

export type AssigneeRow = { id: string; role: string; person: string; email: string | null; nodeName: string; canRevoke: boolean };

function RevokeButton({ id, person }: { id: string; person: string }) {
  const t = useTranslations();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      aria-label={t("organisation.assignees.revoke", { name: person })}
      onClick={() =>
        startTransition(async () => {
          const r = await revokeRole(id);
          if (r?.error) toast.error(t(r.error));
          else if (r?.success) toast.success(t(r.success));
        })
      }
    >
      <UserMinus />
    </Button>
  );
}

/** Zuständige am Knoten (E61): direkt zugewiesen und „von oben“ geltend. */
export function Assignees({
  node,
  direct,
  inherited,
  roles,
  people,
}: {
  node: { id: string; kind: NodeKind };
  direct: AssigneeRow[];
  inherited: AssigneeRow[];
  roles: { value: string; label: string }[];
  people: { id: string; label: string }[];
}) {
  const t = useTranslations("organisation.assignees");
  const [state, action] = useActionState(assignRole, undefined);

  return (
    <section className="rounded-lg border border-line bg-surface-raised p-5 shadow-raised" data-testid="assignees">
      <h2 className="text-base font-semibold text-ink">{t("title")}</h2>
      <p className="mt-1 text-sm text-ink-muted">{t("description")}</p>

      <h3 className="mt-5 text-sm font-semibold text-ink">{t("direct")}</h3>
      {direct.length === 0 ? (
        <p className="mt-2 text-sm text-ink-muted">{t("none")}</p>
      ) : (
        <ul className="mt-2 divide-y divide-line rounded-md border border-line">
          {direct.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{a.person}</p>
                <p className="truncate text-xs text-ink-muted">{a.email}</p>
              </div>
              <span className="text-sm text-ink-muted">{a.role}</span>
              {a.canRevoke ? <RevokeButton id={a.id} person={a.person} /> : null}
            </li>
          ))}
        </ul>
      )}

      {inherited.length > 0 ? (
        <>
          <h3 className="mt-5 text-sm font-semibold text-ink">{t("inherited")}</h3>
          <ul className="mt-2 divide-y divide-line rounded-md border border-line">
            {inherited.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{a.person}</p>
                  <p className="truncate text-xs text-ink-muted">{t("via", { node: a.nodeName })}</p>
                </div>
                <span className="text-sm text-ink-muted">{a.role}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {roles.length > 0 && people.length > 0 ? (
        <form action={action} className="mt-6 grid gap-3 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-ink">{t("assignTitle")}</h3>
          <FormMessage error={state?.error} success={state?.success} />
          <input type="hidden" name="node" value={node.id} />
          <input type="hidden" name="kind" value={node.kind} />
          <div className="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
            <Field label={t("person")} htmlFor="assign-profile">
              <NativeSelect id="assign-profile" name="profile" required defaultValue="">
                <option value="" disabled>
                  {t("choosePerson")}
                </option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={t("role")} htmlFor="assign-role">
              <NativeSelect id="assign-role" name="role" required defaultValue={roles.length === 1 ? roles[0].value : ""}>
                {roles.length > 1 ? (
                  <option value="" disabled>
                    {t("chooseRole")}
                  </option>
                ) : null}
                {roles.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <SubmitButton>{t("assign")}</SubmitButton>
          </div>
          <p className="text-xs text-ink-muted">{t("assignHint")}</p>
        </form>
      ) : null}
    </section>
  );
}
