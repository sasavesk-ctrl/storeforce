"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { CircleCheck, Info, Loader2, OctagonX, Trash2, TriangleAlert } from "lucide-react";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { checkShift, deleteShift, saveShift, type ShiftInput } from "./actions";
import { conflictText } from "./conflict-text";
import { formatDuration, suggestBreak, toMinutes, validateShiftTimes, type Conflict } from "./plan";
import type { PlanRow, PlanShift, PlanTemplate } from "./types";

export type DialogTarget = { shift: PlanShift } | { day: string; employeeId: string | null };

/** Ende "24:00" wird im Zeitfeld als "00:00" gezeigt und umgekehrt (E78) */
const toEndField = (v: string) => (v === "24:00" ? "00:00" : v);
const fromEndField = (v: string) => (v === "00:00" ? "24:00" : v);

const TIME_ERRORS: Record<string, string> = {
  shift_time: "planning.errors.shiftTime",
  shift_order: "planning.errors.shiftOrder",
  shift_grid: "planning.errors.shiftGrid",
  break_invalid: "planning.errors.breakInvalid",
};

/**
 * Schicht anlegen oder ändern. Die Pause folgt dem Arbeitsgesetz, bis sie von Hand geändert
 * wird (E34). Die Konfliktprüfung läuft während der Eingabe; eine Doppelbuchung sperrt das
 * Speichern, Warnungen nicht (E76).
 */
export function ShiftDialog({
  target,
  onClose,
  locationId,
  rows,
  templates,
  canEdit,
}: {
  target: DialogTarget | null;
  onClose: () => void;
  locationId: string;
  rows: PlanRow[];
  templates: PlanTemplate[];
  canEdit: boolean;
}) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        {target ? (
          <ShiftForm
            key={"shift" in target ? `${target.shift.id}-${target.shift.version}` : `${target.day}-${target.employeeId}`}
            target={target}
            onClose={onClose}
            locationId={locationId}
            rows={rows}
            templates={templates}
            canEdit={canEdit}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ShiftForm({
  target,
  onClose,
  locationId,
  rows,
  templates,
  canEdit,
}: {
  target: DialogTarget;
  onClose: () => void;
  locationId: string;
  rows: PlanRow[];
  templates: PlanTemplate[];
  canEdit: boolean;
}) {
  const t = useTranslations();
  const tp = useTranslations("planning.shift");
  const tc = useTranslations("planning.conflicts");
  const router = useRouter();
  const existing = "shift" in target ? target.shift : null;

  const [templateId, setTemplateId] = useState(existing?.templateId ?? "");
  const [day, setDay] = useState(existing?.day ?? ("day" in target ? target.day : ""));
  const [starts, setStarts] = useState(existing?.starts ?? "08:00");
  const [ends, setEnds] = useState(toEndField(existing?.ends ?? "14:00"));
  const [breakMinutes, setBreakMinutes] = useState(String(existing?.breakMinutes ?? 15));
  const [breakTouched, setBreakTouched] = useState(existing !== null);
  const [employeeId, setEmployeeId] = useState(existing ? (existing.employeeId ?? "") : "day" in target ? (target.employeeId ?? "") : "");
  const [conflicts, setConflicts] = useState<Conflict[] | null>(existing?.conflicts ?? null);
  const [checkError, setCheckError] = useState<string | undefined>();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();

  const endValue = fromEndField(ends);
  const breakValue = Number(breakMinutes);
  const timeError = validateShiftTimes(starts, endValue, Number.isFinite(breakValue) ? breakValue : -1);
  const span = timeError === "shift_time" || timeError === "shift_order" ? 0 : toMinutes(endValue) - toMinutes(starts);
  const suggested = span > 0 ? suggestBreak(span) : 0;

  const input = useMemo<ShiftInput>(
    () => ({
      id: existing?.id ?? null,
      location: locationId,
      day,
      starts,
      ends: endValue,
      breakMinutes: breakValue,
      employee: employeeId || null,
      template: templateId || null,
      version: existing?.version ?? null,
    }),
    [existing, locationId, day, starts, endValue, breakValue, employeeId, templateId],
  );

  // Live-Prüfung (verzögert, damit nicht jeder Tastendruck eine Abfrage auslöst)
  useEffect(() => {
    if (timeError || !day) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setChecking(true);
      const r = await checkShift(input);
      if (cancelled) return;
      setConflicts(r.conflicts);
      setCheckError(r.error);
      setChecking(false);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [input, timeError, day]);

  // Pausenvorschlag folgt den Zeiten, bis die Pause von Hand geändert wurde
  const applyTimes = (nextStarts: string, nextEnds: string) => {
    if (breakTouched) return;
    const s = toMinutes(nextStarts);
    const e = toMinutes(fromEndField(nextEnds));
    if (Number.isFinite(s) && Number.isFinite(e) && e > s) setBreakMinutes(String(suggestBreak(e - s)));
  };

  const pickTemplate = (id: string) => {
    setTemplateId(id);
    const tpl = templates.find((x) => x.id === id);
    if (!tpl) return;
    setStarts(tpl.starts);
    setEnds(toEndField(tpl.ends));
    setBreakMinutes(String(tpl.breakMinutes));
    setBreakTouched(true);
  };

  const blocked = (conflicts ?? []).some((c) => c.severity === "block");
  const shownError = error ?? (timeError ? TIME_ERRORS[timeError] : checkError);

  const finish = (r: { error?: string; success?: string; stale?: boolean } | undefined) => {
    if (r?.success) {
      toast.success(t(r.success));
      onClose();
    } else if (r?.stale) {
      toast.error(t(r.error ?? "planning.errors.stale"));
      router.refresh();
      onClose();
    } else {
      setError(r?.error ?? "common.unexpectedError");
    }
  };

  const options = rows.filter((r) => r.home || r.employeeId === existing?.employeeId);
  const companyTemplates = templates.filter((x) => x.scope === "company");
  const locationTemplates = templates.filter((x) => x.scope === "location");
  const readOnly = !canEdit;

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (readOnly || blocked || timeError) return;
        setError(undefined);
        startTransition(async () => finish(await saveShift(input)));
      }}
      data-testid="shift-dialog"
    >
      <DialogHeader>
        <DialogTitle>{existing ? tp("edit") : tp("new")}</DialogTitle>
        <DialogDescription className="sr-only">{tp("warningsSave")}</DialogDescription>
      </DialogHeader>
      <FormMessage error={shownError} />

      <Field label={tp("template")} htmlFor="shift-template">
        <NativeSelect id="shift-template" value={templateId} onChange={(e) => pickTemplate(e.target.value)} disabled={readOnly}>
          <option value="">{tp("noTemplate")}</option>
          {companyTemplates.length ? (
            <optgroup label={t("planning.templates.companyTitle")}>
              {companyTemplates.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} ({x.starts}–{x.ends})
                </option>
              ))}
            </optgroup>
          ) : null}
          {locationTemplates.length ? (
            <optgroup label={t("planning.templates.locationTitle")}>
              {locationTemplates.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} ({x.starts}–{x.ends})
                </option>
              ))}
            </optgroup>
          ) : null}
        </NativeSelect>
      </Field>

      <Field label={tp("employee")} htmlFor="shift-employee">
        <NativeSelect id="shift-employee" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} disabled={readOnly}>
          <option value="">{tp("openOption")}</option>
          {options.map((r) => (
            <option key={r.employeeId} value={r.employeeId}>
              {r.name}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={tp("day")} htmlFor="shift-day">
          <Input id="shift-day" type="date" required value={day} onChange={(e) => setDay(e.target.value)} disabled={readOnly} className="h-10" />
        </Field>
        <Field label={tp("starts")} htmlFor="shift-starts">
          <Input
            id="shift-starts"
            type="time"
            step={300}
            required
            value={starts}
            onChange={(e) => {
              setStarts(e.target.value);
              applyTimes(e.target.value, ends);
            }}
            disabled={readOnly}
            className="h-10"
          />
        </Field>
        <Field label={tp("ends")} htmlFor="shift-ends">
          <Input
            id="shift-ends"
            type="time"
            step={300}
            required
            value={ends}
            onChange={(e) => {
              setEnds(e.target.value);
              applyTimes(starts, e.target.value);
            }}
            disabled={readOnly}
            className="h-10"
          />
        </Field>
      </div>
      <p className="-mt-2 text-xs text-ink-muted">{tp("endsHint")}</p>

      <Field
        label={tp("break")}
        htmlFor="shift-break"
        hint={span > 0 ? `${tp("breakSuggested", { minutes: suggested })} · ${tp("work", { duration: formatDuration(Math.max(0, span - (Number(breakMinutes) || 0))) })}` : undefined}
      >
        <Input
          id="shift-break"
          type="number"
          min={0}
          max={180}
          step={5}
          inputMode="numeric"
          required
          value={breakMinutes}
          onChange={(e) => {
            setBreakMinutes(e.target.value);
            setBreakTouched(true);
          }}
          disabled={readOnly}
          className="h-10 w-28"
        />
      </Field>

      <ConflictList conflicts={conflicts} checking={checking} hidden={!!timeError} t={tc} tp={tp} />

      {readOnly ? null : (
        <DialogFooter className="gap-2 sm:justify-between">
          {existing ? (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={pending}
              className="text-danger"
              onClick={() => {
                if (!window.confirm(tp("deleteConfirm"))) return;
                startTransition(async () => finish(await deleteShift(existing.id, existing.version)));
              }}
            >
              <Trash2 />
              {tp("delete")}
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" size="lg" disabled={pending || blocked || !!timeError}>
            {pending ? <Loader2 className="animate-spin" /> : null}
            {tp("save")}
          </Button>
        </DialogFooter>
      )}
    </form>
  );
}

function ConflictList({
  conflicts,
  checking,
  hidden,
  t,
  tp,
}: {
  conflicts: Conflict[] | null;
  checking: boolean;
  hidden: boolean;
  t: ReturnType<typeof useTranslations>;
  tp: ReturnType<typeof useTranslations>;
}) {
  if (hidden) return null;
  const list = conflicts ?? [];
  const blocked = list.some((c) => c.severity === "block");
  const warned = list.some((c) => c.severity === "warning");
  return (
    <section className="grid gap-2 rounded-md border border-line bg-surface p-3" aria-live="polite" data-testid="shift-conflicts">
      <p className="flex items-center gap-2 text-sm font-medium text-ink">
        {t("title")}
        {checking ? (
          <span className="flex items-center gap-1 text-xs font-normal text-ink-muted">
            <Loader2 className="size-3 animate-spin" />
            {tp("checking")}
          </span>
        ) : null}
      </p>
      {conflicts === null ? null : list.length === 0 ? (
        <p className="flex items-center gap-1.5 text-sm text-success">
          <CircleCheck className="size-4" />
          {tp("noConflicts")}
        </p>
      ) : (
        <ul className="grid gap-1.5">
          {list.map((c, i) => (
            <li
              key={`${c.code}-${i}`}
              className={cn(
                "flex items-start gap-1.5 text-sm",
                c.severity === "block" ? "text-danger" : c.severity === "warning" ? "text-warning" : "text-ink-muted",
              )}
              data-severity={c.severity}
            >
              {c.severity === "block" ? (
                <OctagonX className="mt-0.5 size-4 shrink-0" />
              ) : c.severity === "warning" ? (
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              ) : (
                <Info className="mt-0.5 size-4 shrink-0" />
              )}
              <span>
                <span className="font-medium">{t(`severity.${c.severity}`)}:</span> {conflictText(t, c)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {blocked ? <p className="text-xs text-danger">{tp("blocked")}</p> : warned ? <p className="text-xs text-ink-muted">{tp("warningsSave")}</p> : null}
    </section>
  );
}
