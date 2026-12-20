"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { UserMinus } from "lucide-react";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { assignRole, revokeRole } from "@/modules/organisation/actions";

export type RoleRow = { id: string; role: string; roleLabel: string; nodeName: string; auto: boolean; canRevoke: boolean };
export type RoleNodeOption = { value: string; nodeId: string; kind: "root" | "unit" | "location"; label: string; roles: string[] };

function RevokeButton({ id, label }: { id: string; label: string }) {
  const t = useTranslations();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      aria-label={t("employees.roles.revoke", { role: label })}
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

/** Rollen der Person (Rolle × Knoten). Shop-Mitarbeiter kommt automatisch (E66). */
export function RolesSection({
  profileId,
  rows,
  nodes,
  roleLabels,
}: {
  profileId: string | null;
  rows: RoleRow[];
  nodes: RoleNodeOption[];
  roleLabels: Record<string, string>;
}) {
  const t = useTranslations("employees.roles");
  const tr = useTranslations();
  const [state, action] = useActionState(assignRole, undefined);
  const [chosen, setNode] = useState(nodes[0]?.value ?? "");
  // Die Auswahl kann nach dem Neuladen der Seitendaten fehlen (z. B. Konto gerade erstellt)
  const selected = nodes.find((n) => n.value === chosen) ?? nodes[0];
  const node = selected?.value ?? "";
  useEffect(() => {
    if (state?.success) toast.success(tr(state.success));
  }, [state, tr]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4" data-testid="roles">
      {rows.length === 0 ? (
        <p className="text-sm text-ink-muted">{t("none")}</p>
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{r.roleLabel}</p>
                <p className="text-xs break-words text-ink-muted">
                  {r.nodeName}
                  {r.auto ? ` · ${t("auto")}` : ""}
                </p>
              </div>
              {r.canRevoke ? <RevokeButton id={r.id} label={r.roleLabel} /> : null}
            </li>
          ))}
        </ul>
      )}
      {profileId && nodes.length ? (
        <form action={action} className="grid gap-3 rounded-md border border-dashed border-line p-3">
          <p className="text-sm font-medium text-ink">{t("add")}</p>
          <FormMessage error={state?.error} />
          <input type="hidden" name="profile" value={profileId} />
          <input type="hidden" name="node" value={selected?.nodeId ?? ""} />
          <input type="hidden" name="kind" value={selected?.kind ?? ""} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("node")} htmlFor="role-node">
              <NativeSelect id="role-node" value={node} onChange={(e) => setNode(e.target.value)}>
                {nodes.map((n) => (
                  <option key={n.value} value={n.value}>
                    {n.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={t("role")} htmlFor="role-role">
              <NativeSelect id="role-role" name="role" key={node}>
                {(selected?.roles ?? []).map((r) => (
                  <option key={r} value={r}>
                    {roleLabels[r]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <div>
            <SubmitButton variant="outline">{t("assign")}</SubmitButton>
          </div>
        </form>
      ) : null}
      {!profileId ? <p className="text-sm text-ink-muted">{t("needsAccount")}</p> : null}
    </div>
  );
}
