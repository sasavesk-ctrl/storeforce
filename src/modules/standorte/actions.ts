"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCompanyContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { CANTONS } from "./cantons";
import { parseWeek, validateSpans, validateWeek, type Span } from "./hours";

/*
 * Schreibende Abläufe für Standorte (Etappe 4). Alle über RPCs mit dem Konto der Person;
 * die Datenbank prüft Recht (location.edit am Standort) und Regeln verbindlich.
 */

export type LocationFormState = { error?: string; success?: string; values?: Record<string, string> } | undefined;

type DbError = { code?: string; hint?: string | null; message: string };

const HINTS: Record<string, string> = {
  code_taken: "organisation.errors.codeTaken",
  canton: "locations.errors.canton",
  set_locked: "locations.errors.setLocked",
  set_not_latest: "locations.errors.setNotLatest",
  spans_invalid: "locations.errors.spansInvalid",
  span_order: "locations.errors.spanOrder",
  span_grid: "locations.errors.spanGrid",
  span_overlap: "locations.errors.spanOverlap",
  spans_too_many: "locations.errors.spansTooMany",
  spans_required: "locations.errors.spansRequired",
  date_order: "locations.errors.dateOrder",
  range: "locations.errors.range",
  overlap: "locations.errors.overlap",
  no_holiday: "locations.errors.noHoliday",
};

function mapError(error: DbError) {
  if (error.hint && HINTS[error.hint]) return HINTS[error.hint];
  if (error.code === "42501") return "locations.errors.forbidden";
  if (error.code === "23514" || error.code === "22023" || error.code === "22007") return "locations.errors.invalid";
  console.error("Standorte: Änderung fehlgeschlagen", error.code, error.message);
  return "common.unexpectedError";
}

/** Schreibender Zugang: nie im Support-Zugriff (E55) */
async function writer() {
  const ctx = await requireCompanyContext();
  if (ctx.readOnly) return null;
  return await createClient();
}

function refresh(locationId: string) {
  revalidatePath("/standorte");
  revalidatePath(`/standorte/${locationId}`);
  revalidatePath("/organisation");
  revalidatePath("/profil");
}

/** Leere Werte als SQL-NULL senden (die generierten Typen kennen NULL hier nicht) */
function n<T>(value: T | null | undefined): T {
  return (value ?? null) as T;
}

const formValues = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;

const id = z.guid();
const isoDate = z.iso.date();
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));
const minutes = z.coerce.number().int().min(0).max(240);

/** Zeitspannen aus einem versteckten JSON-Feld; prüft wie die Datenbank */
function spansFrom(raw: string | undefined): { spans: Span[] } | { error: string } {
  try {
    const value: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(value) || !value.every((s) => Array.isArray(s) && s.length === 2 && s.every((x) => typeof x === "string"))) {
      return { error: HINTS.spans_invalid };
    }
    const spans = value as Span[];
    const err = validateSpans(spans);
    return err ? { error: HINTS[err] } : { spans };
  } catch {
    return { error: HINTS.spans_invalid };
  }
}

// Stammdaten (E28) ---------------------------------------------------------------------------

const detailsSchema = z.object({
  location: id,
  name: z.string().trim().min(1).max(120),
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,15}$/),
  street: optionalText(120),
  postalCode: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.string().regex(/^[0-9]{4}$/).nullable()),
  city: optionalText(80),
  canton: z.enum(CANTONS),
  leadMinutes: minutes,
  trailMinutes: minutes,
});

export async function saveLocationDetails(_prev: LocationFormState, formData: FormData): Promise<LocationFormState> {
  const values = formValues(formData);
  const db = await writer();
  if (!db) return { error: "locations.errors.readOnly", values };
  const parsed = detailsSchema.safeParse(values);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    if (field === "postalCode") return { error: "locations.errors.postalCode", values };
    if (field === "leadMinutes" || field === "trailMinutes") return { error: "locations.errors.minutes", values };
    return { error: "locations.errors.invalid", values };
  }
  const d = parsed.data;
  const { error } = await db.rpc("update_location_details", {
    p_location: d.location,
    p_name: d.name,
    p_short_code: d.code,
    p_street: n(d.street),
    p_postal_code: n(d.postalCode),
    p_city: n(d.city),
    p_canton: d.canton,
    p_lead_minutes: d.leadMinutes,
    p_trail_minutes: d.trailMinutes,
  });
  if (error) return { error: mapError(error), values };
  refresh(d.location);
  return { success: "common.saved" };
}

// Öffnungszeiten (E24, E74) ------------------------------------------------------------------

export async function saveOpeningHours(_prev: LocationFormState, formData: FormData): Promise<LocationFormState> {
  const values = formValues(formData);
  const db = await writer();
  if (!db) return { error: "locations.errors.readOnly" };
  const location = id.safeParse(values.location);
  const set = values.set ? id.safeParse(values.set) : null;
  const validFrom = isoDate.safeParse(values.validFrom);
  if (!location.success || (set && !set.success) || !validFrom.success) return { error: "locations.errors.invalid" };
  let week;
  try {
    week = parseWeek(JSON.parse(values.week || "{}"));
  } catch {
    week = null;
  }
  if (!week) return { error: HINTS.spans_invalid };
  const invalid = validateWeek(week);
  if (invalid) return { error: HINTS[invalid.error] };
  const { error } = await db.rpc("save_opening_hours", {
    p_location: location.data,
    p_set: n(set?.data),
    p_valid_from: validFrom.data,
    p_week: week,
  });
  if (error) return { error: mapError(error) };
  refresh(location.data);
  return { success: "locations.hours.saved" };
}

export async function deleteOpeningHours(setId: string, locationId: string): Promise<LocationFormState> {
  const db = await writer();
  if (!db) return { error: "locations.errors.readOnly" };
  if (!id.safeParse(setId).success || !id.safeParse(locationId).success) return { error: "locations.errors.invalid" };
  const { error } = await db.rpc("delete_opening_hours", { p_set: setId });
  if (error) return { error: mapError(error) };
  refresh(locationId);
  return { success: "locations.hours.deleted" };
}

// Ausnahmen (E26) ----------------------------------------------------------------------------

export async function saveException(_prev: LocationFormState, formData: FormData): Promise<LocationFormState> {
  const values = formValues(formData);
  const db = await writer();
  if (!db) return { error: "locations.errors.readOnly" };
  const parsed = z
    .object({
      location: id,
      exception: z
        .string()
        .optional()
        .transform((v) => (v ? v : null))
        .pipe(id.nullable()),
      dateFrom: isoDate,
      dateTo: z
        .string()
        .optional()
        .transform((v) => (v ? v : null))
        .pipe(isoDate.nullable()),
      kind: z.enum(["closed", "hours"]),
      label: z.string().trim().min(1).max(80),
      isHoliday: z
        .string()
        .optional()
        .transform((v) => v === "on"),
    })
    .safeParse(values);
  if (!parsed.success) return { error: "locations.errors.invalid" };
  const e = parsed.data;
  const dateTo = e.dateTo ?? e.dateFrom;
  if (dateTo < e.dateFrom) return { error: HINTS.date_order };
  let spans: Span[] = [];
  if (e.kind === "hours") {
    const result = spansFrom(values.spans);
    if ("error" in result) return { error: result.error };
    if (result.spans.length === 0) return { error: HINTS.spans_required };
    spans = result.spans;
  }
  const { error } = await db.rpc("save_location_exception", {
    p_location: e.location,
    p_id: n(e.exception),
    p_date_from: e.dateFrom,
    p_date_to: dateTo,
    p_kind: e.kind,
    p_label: e.label,
    p_is_holiday: e.isHoliday,
    p_spans: spans,
  });
  if (error) return { error: mapError(error) };
  refresh(e.location);
  return { success: e.exception ? "common.saved" : "locations.exceptions.created" };
}

export async function deleteException(exceptionId: string, locationId: string): Promise<LocationFormState> {
  const db = await writer();
  if (!db) return { error: "locations.errors.readOnly" };
  if (!id.safeParse(exceptionId).success || !id.safeParse(locationId).success) return { error: "locations.errors.invalid" };
  const { error } = await db.rpc("delete_location_exception", { p_id: exceptionId });
  if (error) return { error: mapError(error) };
  refresh(locationId);
  return { success: "locations.exceptions.deleted" };
}

// Feiertage (E71) ----------------------------------------------------------------------------

export async function saveHolidayChoice(_prev: LocationFormState, formData: FormData): Promise<LocationFormState> {
  const values = formValues(formData);
  const db = await writer();
  if (!db) return { error: "locations.errors.readOnly" };
  const parsed = z
    .object({
      location: id,
      holiday: z.string().regex(/^[a-z_]{2,40}$/),
      day: isoDate,
      choice: z.enum(["closed", "hours", "regular"]),
    })
    .safeParse(values);
  if (!parsed.success) return { error: "locations.errors.invalid" };
  const h = parsed.data;
  let spans: Span[] | null = null;
  if (h.choice === "hours") {
    const result = spansFrom(values.spans);
    if ("error" in result) return { error: result.error };
    if (result.spans.length === 0) return { error: HINTS.spans_required };
    spans = result.spans;
  }
  const { error } = await db.rpc("set_holiday_choice", {
    p_location: h.location,
    p_holiday_key: h.holiday,
    p_day: h.day,
    p_choice: h.choice,
    p_spans: n(spans),
  });
  if (error) return { error: mapError(error) };
  refresh(h.location);
  return { success: "locations.holidays.saved" };
}
