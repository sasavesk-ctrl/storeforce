"use client";

import { useTranslations } from "next-intl";
import { CircleAlert, Info, TriangleAlert, UserRoundX } from "lucide-react";
import { cn } from "@/lib/utils";
import { conflictText } from "./conflict-text";
import { worstSeverity } from "./plan";
import type { PlanShift } from "./types";

/**
 * Schichtkarte gemäss Designsystem (ShiftCard): Zeit fett und tabellarisch, darunter Vorlage
 * und Pause oder die wichtigste Warnung. Entwurf = weiss mit gestricheltem Rand, offen =
 * Orange-Fläche mit Symbol und „Offen“. Warnungen: Symbol plus Text, nie nur Farbe.
 */
export function ShiftCard({
  shift,
  onOpen,
  employeeName,
  compact = false,
}: {
  shift: PlanShift;
  onOpen?: (shift: PlanShift) => void;
  /** Name in Listen ohne Zeilen (mobil, Tagesansicht) */
  employeeName?: string;
  compact?: boolean;
}) {
  const t = useTranslations("planning");
  const tc = useTranslations("planning.conflicts");
  const time = `${shift.starts}–${shift.ends}`;
  const open = shift.employeeId === null;
  const worst = worstSeverity(shift.conflicts);
  const shown = [...shift.conflicts].sort((a, b) => rank(b.severity) - rank(a.severity))[0];
  const all = shift.conflicts.map((c) => `${tc(`severity.${c.severity}`)}: ${conflictText(tc, c)}`).join("\n");

  const body = (
    <>
      <span className="flex items-center gap-1">
        <span className="font-semibold tabular-nums text-ink">{time}</span>
        {worst === "block" || worst === "warning" ? (
          <TriangleAlert className={cn("size-3.5 shrink-0", worst === "block" ? "text-danger" : "text-warning")} aria-hidden />
        ) : worst === "info" ? (
          <Info className="size-3.5 shrink-0 text-ink-muted" aria-hidden />
        ) : null}
      </span>
      {employeeName ? <span className="truncate text-ink">{employeeName}</span> : null}
      {open ? (
        <span className="flex items-center gap-1 font-medium text-warning">
          <UserRoundX className="size-3.5" aria-hidden />
          {t("open")}
        </span>
      ) : null}
      {compact ? null : shown ? (
        <span className={cn("flex items-start gap-1", shown.severity === "info" ? "text-ink-muted" : "text-warning", shown.severity === "block" && "text-danger")}>
          {shown.severity === "info" ? null : <CircleAlert className="mt-px size-3 shrink-0" aria-hidden />}
          <span className="line-clamp-2">{conflictText(tc, shown)}</span>
        </span>
      ) : (
        <span className="line-clamp-2 text-ink-muted">
          {[shift.templateName, shift.breakMinutes ? t("break", { minutes: shift.breakMinutes }) : null].filter(Boolean).join(" · ")}
        </span>
      )}
      {shift.conflicts.length > 0 ? <span className="sr-only">{all}</span> : null}
    </>
  );

  const className = cn(
    "grid w-full min-w-0 gap-0.5 rounded-sm border px-2 py-1.5 text-left text-xs leading-tight",
    open ? "border-warning bg-warning-soft" : "border-dashed border-line-strong bg-surface-raised",
    worst === "block" && "border-solid border-danger bg-danger-soft",
  );

  if (!onOpen) {
    return (
      <div className={className} title={all || undefined} data-testid="shift-card" data-severity={worst ?? "none"}>
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={cn(className, "min-h-11 cursor-pointer transition-shadow hover:shadow-overlay focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none md:min-h-0")}
      title={all || undefined}
      onClick={() => onOpen(shift)}
      data-testid="shift-card"
      data-severity={worst ?? "none"}
    >
      {body}
    </button>
  );
}

const rank = (s: string) => (s === "block" ? 3 : s === "warning" ? 2 : 1);
