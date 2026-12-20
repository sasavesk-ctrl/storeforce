"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FolderPlus, MoveRight, Pencil, Power, PowerOff, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/field";
import { NativeSelect } from "@/components/native-select";
import type { NodeKind } from "@/lib/auth/roles";
import { CANTONS } from "@/modules/standorte/cantons";
import { createLocation, createUnit, moveNode, setNodeActive, updateLocation, updateUnit } from "./actions";
import { FormDialog } from "@/components/form-dialog";

type Node = { id: string; kind: NodeKind; name: string; active: boolean; levelTypeId: string | null; shortCode: string | null };

function LevelTypeSelect({ levelTypes, value }: { levelTypes: { id: string; name: string }[]; value?: string | null }) {
  const t = useTranslations("organisation");
  return (
    <Field label={t("levelType")} htmlFor="levelType">
      <NativeSelect id="levelType" name="levelType" defaultValue={value ?? ""}>
        <option value="">{t("noLevelType")}</option>
        {levelTypes.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </NativeSelect>
    </Field>
  );
}

function LocationFields({ name, code, withCanton }: { name?: string; code?: string | null; withCanton?: boolean }) {
  const t = useTranslations("organisation");
  const tc = useTranslations("cantons");
  return (
    <>
      <Field label={t("locationName")} htmlFor="name" required>
        <Input id="name" name="name" required maxLength={120} defaultValue={name} className="h-10" autoFocus />
      </Field>
      <Field label={t("shortCode")} htmlFor="code" required hint={t("shortCodeHint")}>
        <Input id="code" name="code" required maxLength={16} pattern="[A-Za-z0-9][A-Za-z0-9\-]{0,15}" defaultValue={code ?? ""} className="h-10 uppercase" />
      </Field>
      {withCanton ? (
        <Field label={t("canton")} htmlFor="canton" required>
          <NativeSelect id="canton" name="canton" required defaultValue="">
            <option value="" disabled>
              –
            </option>
            {CANTONS.map((c) => (
              <option key={c} value={c}>
                {tc(c)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
    </>
  );
}

/** Aktionen am gewählten Knoten, nur wenn das Recht besteht (die Datenbank prüft trotzdem). */
export function NodeActions({
  node,
  canManage,
  canAddUnit,
  canAddLocation,
  levelTypes,
  targets,
  stats,
  blockers,
  parentActive,
}: {
  node: Node;
  canManage: boolean;
  canAddUnit: boolean;
  canAddLocation: boolean;
  levelTypes: { id: string; name: string }[];
  targets: { id: string; label: string }[];
  stats: { units: number; locations: number; assignments: number };
  blockers: string[];
  parentActive: boolean;
}) {
  const t = useTranslations("organisation");
  const tAll = useTranslations();
  const [pending, startTransition] = useTransition();
  const isRoot = node.kind === "root";
  const kind = node.kind === "location" ? "location" : "unit";

  const toggleActive = () =>
    startTransition(async () => {
      const r = await setNodeActive(node.id, kind, !node.active);
      if (r?.error) toast.error(tAll(r.error));
      else if (r?.success) toast.success(tAll(r.success));
    });

  if (!canManage && !canAddUnit && !canAddLocation) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {canAddUnit && node.active ? (
        <FormDialog trigger={<><FolderPlus />{t("newUnit")}</>} title={t("newUnitTitle", { parent: node.name })} submit={t("create")} action={createUnit}>
          <input type="hidden" name="parent" value={node.id} />
          <Field label={t("unitName")} htmlFor="name" required>
            <Input id="name" name="name" required maxLength={120} className="h-10" autoFocus />
          </Field>
          <LevelTypeSelect levelTypes={levelTypes} />
        </FormDialog>
      ) : null}
      {canAddLocation && node.active ? (
        <FormDialog trigger={<><Store />{t("newLocation")}</>} title={t("newLocationTitle", { parent: node.name })} submit={t("create")} action={createLocation}>
          <input type="hidden" name="unit" value={node.id} />
          <LocationFields withCanton />
        </FormDialog>
      ) : null}
      {canManage && !isRoot ? (
        <>
          <FormDialog
            trigger={<><Pencil />{t("edit")}</>}
            title={t("editTitle", { name: node.name })}
            submit={tAll("platform.detail.save")}
            action={node.kind === "location" ? updateLocation : updateUnit}
          >
            {node.kind === "location" ? (
              <>
                <input type="hidden" name="location" value={node.id} />
                <LocationFields name={node.name} code={node.shortCode} />
              </>
            ) : (
              <>
                <input type="hidden" name="unit" value={node.id} />
                <Field label={t("unitName")} htmlFor="name" required>
                  <Input id="name" name="name" required maxLength={120} defaultValue={node.name} className="h-10" autoFocus />
                </Field>
                <LevelTypeSelect levelTypes={levelTypes} value={node.levelTypeId} />
              </>
            )}
          </FormDialog>
          {node.active ? (
            <FormDialog
              trigger={<><MoveRight />{t("move")}</>}
              title={t("moveTitle", { name: node.name })}
              description={
                node.kind === "location"
                  ? t("movePreviewLocation")
                  : t("movePreview", { units: stats.units, locations: stats.locations, assignments: stats.assignments })
              }
              submit={t("moveSubmit")}
              action={moveNode}
            >
              <input type="hidden" name="node" value={node.id} />
              <input type="hidden" name="kind" value={kind} />
              {targets.length ? (
                <Field label={t("moveTarget")} htmlFor="target" required>
                  <NativeSelect id="target" name="target" required defaultValue="">
                    <option value="" disabled>
                      {t("moveChoose")}
                    </option>
                    {targets.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.label}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              ) : (
                <p className="text-sm text-ink-muted">{t("noTargets")}</p>
              )}
            </FormDialog>
          ) : null}
          {node.active ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={pending || blockers.length > 0}
              onClick={toggleActive}
              title={blockers.length ? t("deactivateBlocked") : undefined}
            >
              <PowerOff />
              {t("deactivate")}
            </Button>
          ) : (
            <Button type="button" variant="outline" size="lg" disabled={pending || !parentActive} onClick={toggleActive}>
              <Power />
              {t("reactivate")}
            </Button>
          )}
          {node.active && blockers.length > 0 ? (
            <p className="w-full text-xs text-ink-muted" data-testid="deactivate-blocked">
              {t("deactivateBlockedList", { names: blockers.join(", ") })}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
