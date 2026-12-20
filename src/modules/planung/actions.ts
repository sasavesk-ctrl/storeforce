"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCompanyAdmin, requireCompanyContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { toConflict, validateShiftTimes, type Conflict } from "./plan";

/*
 * Schreibende Abläufe der Planung (Etappe 5). Alle über RPCs mit dem Konto der Person; die
 * Datenbank prüft Recht (plan.edit an der Filiale), Regeln und Doppelbuchungen verbindlich.
 */

export type PlanResult = { error?: string; success?: string; stale?: boolean } | undefined;
export type TemplateFormState = { error?: string; success?: string } | undefined;

type DbError = { code?: string; hint?: string | null; message: string };

const HINTS: Record<string, string> = {
  double_booking: "planning.errors.doubleBooking",
  stale: "planning.errors.stale",
  not_found: "planning.errors.notFound",
  shift_time: "planning.errors.shiftTime",
  break_invalid: "planning.errors.breakInvalid",
  day_range: "planning.errors.dayRange",
  employee_not_planable: "planning.errors.employeeNotPlanable",
  template_invalid: "planning.errors.templateInvalid",
  template_name_taken: "planning.errors.templateNameTaken",
};

function mapError(error: DbError) {
  if (error.hint && HINTS[error.hint]) return HINTS[error.hint];
  if (error.code === "42501") return "planning.errors.forbidden";
  if (error.code === "23514" || error.code === "22023" || error.code === "22007" || error.code === "22008") {
    return "planning.errors.invalid";
  }
  console.error("Planung: Änderung fehlgeschlagen", error.code, error.message);
  return "common.unexpectedError";
}

const TIME_ERRORS: Record<string, string> = {
  shift_time: "planning.errors.shiftTime",
  shift_order: "planning.errors.shiftOrder",
  shift_grid: "planning.errors.shiftGrid",
  break_invalid: "planning.errors.breakInvalid",
};

/** Schreibender Zugang: nie im Support-Zugriff (E55) */
async function writer() {
  const ctx = await requireCompanyContext();
  if (ctx.readOnly) return null;
  return await createClient();
}

/** Leere Werte als SQL-NULL senden (die generierten Typen kennen NULL hier nicht) */
function n<T>(value: T | null | undefined): T {
  return (value ?? null) as T;
}

/** "00:00" als Ende bedeutet Mitternacht (24:00), Schichten gehen nie über Mitternacht (E78) */
const endTime = (value: string) => (value === "00:00" ? "24:00" : value);

const shiftInput = z.object({
  id: z.guid().nullable(),
  location: z.guid(),
  day: z.iso.date(),
  starts: z.string(),
  ends: z.string().transform(endTime),
  breakMinutes: z.coerce.number().int(),
  employee: z.guid().nullable(),
  template: z.guid().nullable(),
  version: z.number().int().nullable(),
});
export type ShiftInput = z.input<typeof shiftInput>;

/** Konfliktprüfung für den Dialog (live während der Eingabe, E76) */
export async function checkShift(input: ShiftInput): Promise<{ conflicts: Conflict[]; error?: string }> {
  await requireCompanyContext();
  const parsed = shiftInput.safeParse(input);
  if (!parsed.success) return { conflicts: [] };
  const v = parsed.data;
  const timeError = validateShiftTimes(v.starts, v.ends, v.breakMinutes);
  if (timeError) return { conflicts: [], error: TIME_ERRORS[timeError] };
  const db = await createClient();
  const { data, error } = await db.rpc("check_shift", {
    p_location: v.location,
    p_day: v.day,
    p_starts: v.starts,
    p_ends: v.ends,
    p_break: v.breakMinutes,
    p_employee: n(v.employee),
    p_shift: n(v.id),
  });
  if (error) return { conflicts: [], error: mapError(error) };
  return { conflicts: (data ?? []).map(toConflict) };
}

export async function saveShift(input: ShiftInput): Promise<PlanResult> {
  const db = await writer();
  if (!db) return { error: "planning.errors.forbidden" };
  const parsed = shiftInput.safeParse(input);
  if (!parsed.success) return { error: "planning.errors.invalid" };
  const v = parsed.data;
  const timeError = validateShiftTimes(v.starts, v.ends, v.breakMinutes);
  if (timeError) return { error: TIME_ERRORS[timeError] };
  const { error } = await db.rpc("save_shift", {
    p_id: n(v.id),
    p_location: v.location,
    p_day: v.day,
    p_starts: v.starts,
    p_ends: v.ends,
    p_break: v.breakMinutes,
    p_employee: n(v.employee),
    p_template: n(v.template),
    p_version: n(v.version),
  });
  revalidatePath("/planung");
  if (error) return { error: mapError(error), stale: error.hint === "stale" || error.hint === "not_found" };
  return { success: v.id ? "planning.shift.updated" : "planning.shift.created" };
}

export async function deleteShift(id: string, version: number): Promise<PlanResult> {
  const db = await writer();
  if (!db) return { error: "planning.errors.forbidden" };
  if (!z.guid().safeParse(id).success) return { error: "planning.errors.invalid" };
  const { error } = await db.rpc("delete_shift", { p_id: id, p_version: version });
  revalidatePath("/planung");
  if (error) return { error: mapError(error), stale: error.hint === "stale" || error.hint === "not_found" };
  return { success: "planning.shift.deleted" };
}

// Vorlagen (E79) ---------------------------------------------------------------------------------

const templateForm = z.object({
  id: z
    .string()
    .optional()
    .transform((v) => v || null)
    .pipe(z.guid().nullable()),
  location: z
    .string()
    .optional()
    .transform((v) => v || null)
    .pipe(z.guid().nullable()),
  name: z.string().trim().min(1).max(40),
  starts: z.string(),
  ends: z.string().transform(endTime),
  breakMinutes: z.coerce.number().int(),
  active: z.string().optional(),
});

export async function saveTemplate(_prev: TemplateFormState, formData: FormData): Promise<TemplateFormState> {
  const db = await writer();
  if (!db) return { error: "planning.errors.forbidden" };
  const parsed = templateForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "planning.errors.templateInvalidForm" };
  const v = parsed.data;
  const timeError = validateShiftTimes(v.starts, v.ends, v.breakMinutes);
  if (timeError) return { error: TIME_ERRORS[timeError] };
  const { error } = await db.rpc("save_shift_template", {
    p_id: n(v.id),
    p_location: n(v.location),
    p_name: v.name,
    p_starts: v.starts,
    p_ends: v.ends,
    p_break: v.breakMinutes,
    p_active: v.id ? v.active === "on" : true,
  });
  if (error) return { error: mapError(error) };
  revalidatePath("/planung", "layout");
  revalidatePath("/administration");
  return { success: v.id ? "planning.templates.updated" : "planning.templates.created" };
}

// Planungsregeln (E77, nur Company Admin) -----------------------------------------------------------

const decimal = (min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((v) => Number(v.replace(",", ".")))
    .pipe(z.number().min(min).max(max).multipleOf(0.5));

const rulesForm = z.object({
  restHours: decimal(8, 24),
  maxDays: z.coerce.number().int().min(1).max(13),
  maxWeeklyHours: decimal(1, 80),
  deviationPct: z.coerce.number().int().min(0).max(100),
});

export async function savePlanningRules(_prev: TemplateFormState, formData: FormData): Promise<TemplateFormState> {
  await requireCompanyAdmin();
  const parsed = rulesForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "administration.planningRules.invalid" };
  const v = parsed.data;
  const db = await createClient();
  const { error } = await db.rpc("set_planning_rules", {
    p_rest_hours: v.restHours,
    p_max_consecutive_days: v.maxDays,
    p_max_weekly_hours: v.maxWeeklyHours,
    p_hours_deviation_pct: v.deviationPct,
  });
  if (error) return { error: mapError(error) };
  revalidatePath("/administration");
  revalidatePath("/planung", "layout");
  return { success: "common.saved" };
}
