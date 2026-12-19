"use client";

import { useActionState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Power, PowerOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { StatusBadge } from "@/components/status-badge";
import type { Role } from "@/lib/auth/roles";
import { addLevelType, moveLevelType, renameLevelType, saveRoleLabels, setLevelTypeActive } from "./actions";

/** Eigene Rollenbezeichnungen (E9). Leer lassen = Standardbezeichnung. */
export function RoleLabelsForm({ roles, readOnly }: { roles: { role: Role; label: string; fallback: string }[]; readOnly: boolean }) {
  const t = useTranslations();
  const [state, action] = useActionState(saveRoleLabels, undefined);
  return (
    <form action={action} className="grid gap-3">
      <FormMessage error={state?.error} success={state?.success} />
      {roles.map((r) => (
        <Field key={r.role} label={r.fallback} htmlFor={`label-${r.role}`}>
          <Input id={`label-${r.role}`} name={r.role} defaultValue={r.label} placeholder={r.fallback} maxLength={60} disabled={readOnly} className="h-10" />
        </Field>
      ))}
      {readOnly ? null : (
        <div>
          <SubmitButton variant="outline">{t("platform.detail.save")}</SubmitButton>
        </div>
      )}
    </form>
  );
}

type LevelType = { id: string; name: string; active: boolean };

function LevelTypeRow({ item, first, last, readOnly }: { item: LevelType; first: boolean; last: boolean; readOnly: boolean }) {
  const t = useTranslations();
  const [state, action] = useActionState(renameLevelType, undefined);
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<{ error?: string; success?: string } | undefined>) =>
    startTransition(async () => {
      const r = await fn();
      if (r?.error) toast.error(t(r.error));
      else if (r?.success) toast.success(t(r.success));
    });

  return (
    <li className="grid gap-2 py-3">
      <form action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={item.id} />
        <Input
          name="name"
          defaultValue={item.name}
          aria-label={t("administration.levelTypes.name")}
          maxLength={60}
          required
          disabled={readOnly}
          className="h-10 min-w-40 flex-1"
        />
        {!item.active ? <StatusBadge tone="neutral">{t("organisation.inactive")}</StatusBadge> : null}
        {readOnly ? null : (
          <>
            <SubmitButton variant="outline">{t("platform.detail.save")}</SubmitButton>
            <Button type="button" variant="ghost" size="lg" disabled={pending || first} aria-label={t("administration.levelTypes.up", { name: item.name })} onClick={() => run(() => moveLevelType(item.id, "up"))}>
              <ArrowUp />
            </Button>
            <Button type="button" variant="ghost" size="lg" disabled={pending || last} aria-label={t("administration.levelTypes.down", { name: item.name })} onClick={() => run(() => moveLevelType(item.id, "down"))}>
              <ArrowDown />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={pending}
              aria-label={item.active ? t("administration.levelTypes.deactivate", { name: item.name }) : t("administration.levelTypes.reactivate", { name: item.name })}
              onClick={() => run(() => setLevelTypeActive(item.id, !item.active))}
            >
              {item.active ? <PowerOff /> : <Power />}
            </Button>
          </>
        )}
      </form>
      <FormMessage error={state?.error} />
    </li>
  );
}

/** Ebenentypen des Unternehmens: anlegen, umbenennen, Reihenfolge, deaktivieren. */
export function LevelTypesForm({ items, readOnly }: { items: LevelType[]; readOnly: boolean }) {
  const t = useTranslations();
  const [state, action] = useActionState(addLevelType, undefined);
  return (
    <div className="grid gap-2">
      {items.length === 0 ? <p className="text-sm text-ink-muted">{t("administration.levelTypes.none")}</p> : null}
      <ul className="divide-y divide-line" data-testid="level-types">
        {items.map((item, i) => (
          <LevelTypeRow key={item.id} item={item} first={i === 0} last={i === items.length - 1} readOnly={readOnly} />
        ))}
      </ul>
      {readOnly ? null : (
        <form action={action} className="grid gap-2 border-t border-line pt-4">
          <FormMessage error={state?.error} success={state?.success} />
          <Field label={t("administration.levelTypes.new")} htmlFor="newLevelType">
            <div className="flex gap-2">
              <Input id="newLevelType" name="name" required maxLength={60} placeholder={t("administration.levelTypes.placeholder")} className="h-10" />
              <SubmitButton variant="outline">{t("administration.levelTypes.add")}</SubmitButton>
            </div>
          </Field>
        </form>
      )}
    </div>
  );
}
