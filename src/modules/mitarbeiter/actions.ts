"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCompanyContext } from "@/lib/auth/session";
import { ROLES } from "@/lib/auth/roles";
import { generateTempPassword } from "@/lib/auth/temp-password";
import { writeAudit } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseAnchor } from "./people";

/*
 * Schreibende Abläufe für Mitarbeiter und Konten (Etappe 3).
 * Mitarbeiter: RPCs mit dem Konto der Person, die Datenbank prüft Rolle × Knoten.
 * Konten: zuerst Prüfung in der Datenbank mit dem Konto der Person, dann Admin-API mit dem
 * Service-Key, dann svc_*-Funktion, die im Namen der Person nochmals prüft.
 */

export type EmployeeFormState =
  | { error?: string; success?: string; tempPassword?: string; email?: string; values?: Record<string, string> }
  | undefined;

type DbError = { code?: string; hint?: string | null; message: string };

const HINTS: Record<string, string> = {
  number_taken: "employees.errors.numberTaken",
  node_inactive: "employees.errors.nodeInactive",
  anchor_required: "employees.errors.anchorRequired",
  term_locked: "employees.errors.termLocked",
  term_not_latest: "employees.errors.termNotLatest",
  term_before_entry: "employees.errors.termBeforeEntry",
  last_term: "employees.errors.lastTerm",
  entry_after_term: "employees.errors.entryAfterTerm",
  last_company_admin: "employees.errors.lastAdmin",
  has_account: "employees.errors.hasAccount",
  employee_inactive: "employees.errors.employeeInactive",
  role_required: "employees.errors.roleRequired",
  auto_role: "employees.errors.autoRole",
  rank: "employees.errors.rank",
  wrong_node: "organisation.errors.wrongNode",
};

function mapError(error: DbError) {
  if (error.hint && HINTS[error.hint]) return HINTS[error.hint];
  if (error.code === "42501") return "employees.errors.forbidden";
  if (error.code === "23514" || error.code === "22023" || error.code === "22007") return "employees.errors.invalid";
  console.error("Mitarbeiter: Änderung fehlgeschlagen", error.code, error.message);
  return "common.unexpectedError";
}

/** Schreibender Zugang: nie im Support-Zugriff (E55) */
async function writer() {
  const ctx = await requireCompanyContext();
  if (ctx.readOnly) return null;
  return { ctx, db: await createClient() };
}

function refresh(employeeId?: string | null) {
  revalidatePath("/mitarbeiter");
  if (employeeId) revalidatePath(`/mitarbeiter/${employeeId}`);
}

const id = z.guid();
const isoDate = z.iso.date();
const optionalDate = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(isoDate.nullable());
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));
const optionalNumber = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v.replace(",", ".")) : null))
  .pipe(z.number().min(0).max(300).nullable());

const masterSchema = z
  .object({
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    personnelNumber: optionalText(30),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .optional()
      .transform((v) => (v ? v : null))
      .pipe(z.email().nullable()),
    phone: optionalText(40),
    entryDate: isoDate,
    exitDate: optionalDate,
    anchor: z.string().transform((v, c) => {
      const a = parseAnchor(v);
      if (!a) c.addIssue({ code: "custom", message: "anchor" });
      return a ?? { location: null, unit: null };
    }),
  })
  .refine((v) => !v.exitDate || v.exitDate >= v.entryDate, { path: ["exitDate"] });

const termSchema = z
  .object({
    kind: z.enum(["salaried", "hourly"]),
    pensum: optionalNumber,
    minHours: optionalNumber,
    maxHours: optionalNumber,
  })
  .refine((v) => (v.kind === "salaried" ? v.pensum !== null && v.pensum > 0 && v.pensum <= 100 : true), { path: ["pensum"] })
  .refine((v) => v.kind === "hourly" || (v.minHours === null && v.maxHours === null))
  .refine((v) => v.minHours === null || v.maxHours === null || v.minHours <= v.maxHours, { path: ["maxHours"] })
  .transform((v) => ({ ...v, pensum: v.kind === "salaried" ? v.pensum : null, minHours: v.kind === "hourly" ? v.minHours : null, maxHours: v.kind === "hourly" ? v.maxHours : null }));

/**
 * Leere Werte als SQL-NULL senden. Die Funktionen haben keine Standardwerte; ein fehlender
 * Schlüssel würde die Funktion nicht finden. Die generierten Typen kennen NULL hier nicht.
 */
function n<T>(value: T | null | undefined): T {
  return (value ?? null) as T;
}

const formValues = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;

function termArgs(t: z.infer<typeof termSchema>) {
  return {
    p_kind: t.kind,
    p_pensum: n(t.pensum),
    p_min_hours: n(t.minHours),
    p_max_hours: n(t.maxHours),
  };
}

// Mitarbeiter -------------------------------------------------------------------------------

export async function createEmployee(_prev: EmployeeFormState, formData: FormData): Promise<EmployeeFormState> {
  const values = formValues(formData);
  const w = await writer();
  if (!w) return { error: "employees.errors.readOnly", values };
  const master = masterSchema.safeParse(values);
  const term = termSchema.safeParse(values);
  if (!master.success || !term.success) return { error: "employees.errors.invalid", values };
  const m = master.data;
  const { data, error } = await w.db.rpc("create_employee", {
    p_first_name: m.firstName,
    p_last_name: m.lastName,
    p_personnel_number: n(m.personnelNumber),
    p_email: n(m.email),
    p_phone: n(m.phone),
    p_entry_date: m.entryDate,
    p_exit_date: n(m.exitDate),
    p_location: n(m.anchor.location),
    p_unit: n(m.anchor.unit),
    ...termArgs(term.data),
  });
  if (error || !data) return { error: error ? mapError(error) : "common.unexpectedError", values };
  refresh();
  redirect(`/mitarbeiter/${data.id}?neu=1`);
}

export async function updateEmployee(_prev: EmployeeFormState, formData: FormData): Promise<EmployeeFormState> {
  const values = formValues(formData);
  const w = await writer();
  if (!w) return { error: "employees.errors.readOnly", values };
  const employee = id.safeParse(values.employee);
  const master = masterSchema.safeParse(values);
  if (!employee.success || !master.success) return { error: "employees.errors.invalid", values };
  const m = master.data;
  const { error } = await w.db.rpc("update_employee", {
    p_employee: employee.data,
    p_first_name: m.firstName,
    p_last_name: m.lastName,
    p_personnel_number: n(m.personnelNumber),
    p_email: n(m.email),
    p_phone: n(m.phone),
    p_entry_date: m.entryDate,
    p_exit_date: n(m.exitDate),
    p_location: n(m.anchor.location),
    p_unit: n(m.anchor.unit),
  });
  if (error) return { error: mapError(error), values };
  refresh(employee.data);
  return { success: "common.saved" };
}

export async function setEmployeeActive(employeeId: string, active: boolean): Promise<EmployeeFormState> {
  const w = await writer();
  if (!w) return { error: "employees.errors.readOnly" };
  if (!id.safeParse(employeeId).success) return { error: "employees.errors.invalid" };
  const { error } = await w.db.rpc("set_employee_active", { p_employee: employeeId, p_active: active });
  if (error) return { error: mapError(error) };
  refresh(employeeId);
  return { success: active ? "employees.detail.reactivated" : "employees.detail.deactivated" };
}

// Anstellung (E68) ---------------------------------------------------------------------------

export async function addTerm(_prev: EmployeeFormState, formData: FormData): Promise<EmployeeFormState> {
  const w = await writer();
  if (!w) return { error: "employees.errors.readOnly" };
  const values = formValues(formData);
  const employee = id.safeParse(values.employee);
  const from = isoDate.safeParse(values.validFrom);
  const term = termSchema.safeParse(values);
  if (!employee.success || !from.success || !term.success) return { error: "employees.errors.invalid" };
  const { error } = await w.db.rpc("add_employment_term", { p_employee: employee.data, p_valid_from: from.data, ...termArgs(term.data) });
  if (error) return { error: mapError(error) };
  refresh(employee.data);
  return { success: "employees.terms.added" };
}

export async function updateTerm(_prev: EmployeeFormState, formData: FormData): Promise<EmployeeFormState> {
  const w = await writer();
  if (!w) return { error: "employees.errors.readOnly" };
  const values = formValues(formData);
  const termId = id.safeParse(values.term);
  const from = isoDate.safeParse(values.validFrom);
  const term = termSchema.safeParse(values);
  if (!termId.success || !from.success || !term.success) return { error: "employees.errors.invalid" };
  const { error } = await w.db.rpc("update_employment_term", { p_term: termId.data, p_valid_from: from.data, ...termArgs(term.data) });
  if (error) return { error: mapError(error) };
  refresh(values.employee);
  return { success: "common.saved" };
}

export async function deleteTerm(termId: string, employeeId: string): Promise<EmployeeFormState> {
  const w = await writer();
  if (!w) return { error: "employees.errors.readOnly" };
  if (!id.safeParse(termId).success) return { error: "employees.errors.invalid" };
  const { error } = await w.db.rpc("delete_employment_term", { p_term: termId });
  if (error) return { error: mapError(error) };
  refresh(employeeId);
  return { success: "employees.terms.deleted" };
}

// Konten (E18, E23, E67, E69) -----------------------------------------------------------------

async function origin() {
  const h = await headers();
  return h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

const accountSchema = z.object({
  method: z.enum(["temp", "invite"]),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  employee: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(id.nullable()),
  firstName: optionalText(100),
  lastName: optionalText(100),
  role: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.enum(ROLES).nullable()),
  node: z.string().optional(),
});

/**
 * Konto anlegen: für einen Mitarbeiter oder als „nur Konto“ mit Rolle. Das temporäre Passwort
 * wird nur in der Antwort zurückgegeben und nirgends gespeichert (E18).
 */
export async function createAccount(_prev: EmployeeFormState, formData: FormData): Promise<EmployeeFormState> {
  const values = formValues(formData);
  const w = await writer();
  if (!w) return { error: "employees.errors.readOnly", values };
  const parsed = accountSchema.safeParse(values);
  if (!parsed.success) return { error: "employees.errors.invalid", values };
  const a = parsed.data;
  const node = a.employee ? null : parseAnchor(a.node);
  if (!a.employee && (!a.role || !node || !a.firstName || !a.lastName)) return { error: "employees.errors.invalid", values };
  const fullName = a.employee ? "" : `${a.firstName} ${a.lastName}`;
  const nodeArgs = { p_unit: n(node?.unit), p_location: n(node?.location) };

  // 1. Darf die Person das? (mit ihrem eigenen Konto geprüft, bevor eine E-Mail rausgeht)
  const { error: checkError } = await w.db.rpc("check_account_create", {
    p_employee: n(a.employee),
    p_role: n(a.role),
    ...nodeArgs,
  });
  if (checkError) return { error: mapError(checkError), values };

  // 2. Auth-Konto anlegen
  const admin = createAdminClient();
  const tempPassword = a.method === "temp" ? generateTempPassword() : null;
  const created = tempPassword
    ? await admin.auth.admin.createUser({ email: a.email, password: tempPassword, email_confirm: true, user_metadata: { full_name: fullName } })
    : await admin.auth.admin.inviteUserByEmail(a.email, {
        data: { full_name: fullName },
        redirectTo: `${await origin()}/auth/confirm?weiter=${encodeURIComponent("/passwort-setzen")}`,
      });
  const user = created.data.user;
  if (created.error || !user) {
    if (created.error?.code === "email_exists" || created.error?.status === 422) return { error: "employees.errors.emailExists", values };
    if (created.error?.status === 429) return { error: "employees.errors.rateLimited", values };
    console.error("Konto anlegen fehlgeschlagen", created.error?.code, created.error?.message);
    return { error: "common.unexpectedError", values };
  }

  // 3. Profil, Verknüpfung bzw. Rolle (im Namen der Person nochmals geprüft)
  const { error } = await admin.rpc("svc_create_account", {
    p_actor: w.ctx.user.id,
    p_user: user.id,
    p_email: a.email,
    p_full_name: fullName,
    p_invite: a.method === "invite",
    p_employee: n(a.employee),
    p_role: n(a.role),
    ...nodeArgs,
  });
  if (error) {
    await admin.auth.admin.deleteUser(user.id);
    return { error: mapError(error), values };
  }
  await writeAudit({
    action: a.method === "invite" ? "auth.invited" : "auth.temp_password_issued",
    actorId: w.ctx.user.id,
    companyId: w.ctx.companyId,
    targetTable: "profiles",
    targetId: user.id,
  });
  refresh(a.employee);
  return tempPassword
    ? { success: "employees.account.created", tempPassword, email: a.email }
    : { success: "employees.account.invited", email: a.email };
}

/** Prüft mit dem Konto der Person, ob sie das Konto verwalten darf (Ast, Rang, nicht sich selbst). */
async function managedAccount(profileId: string) {
  const w = await writer();
  if (!w) return { error: "employees.errors.readOnly" } as const;
  if (!id.safeParse(profileId).success) return { error: "employees.errors.invalid" } as const;
  const { error } = await w.db.rpc("check_account_manage", { p_profile: profileId });
  if (error) return { error: mapError(error) } as const;
  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("id, email, must_change_password, invited_at").eq("id", profileId).single();
  if (!profile) return { error: "common.unexpectedError" } as const;
  return { ...w, admin, profile };
}

async function employeeOf(admin: ReturnType<typeof createAdminClient>, profileId: string) {
  const { data } = await admin.from("employees").select("id").eq("profile_id", profileId).maybeSingle();
  return data?.id ?? null;
}

/** Neues temporäres Passwort durch eine Führungskraft (E23), wird protokolliert. */
export async function issueTempPassword(profileId: string): Promise<EmployeeFormState> {
  const m = await managedAccount(profileId);
  if ("error" in m) return { error: m.error };
  const tempPassword = generateTempPassword();
  const { error } = await m.admin.auth.admin.updateUserById(profileId, { password: tempPassword, email_confirm: true });
  if (error) {
    console.error("Temporäres Passwort fehlgeschlagen", error.code, error.message);
    return { error: "common.unexpectedError" };
  }
  const { error: dbError } = await m.admin.rpc("svc_issue_temp_password", { p_actor: m.ctx.user.id, p_profile: profileId });
  if (dbError) return { error: mapError(dbError) };
  await writeAudit({
    action: "auth.temp_password_issued",
    actorId: m.ctx.user.id,
    companyId: m.ctx.companyId,
    targetTable: "profiles",
    targetId: profileId,
  });
  refresh(await employeeOf(m.admin, profileId));
  return { success: "employees.account.tempIssued", tempPassword, email: m.profile.email };
}

/** Einladung erneut senden, solange sie nicht angenommen ist */
export async function resendInvite(profileId: string): Promise<EmployeeFormState> {
  const m = await managedAccount(profileId);
  if ("error" in m) return { error: m.error };
  if (!m.profile.invited_at || !m.profile.must_change_password) return { error: "employees.errors.notInvited" };
  const { error } = await m.admin.auth.admin.inviteUserByEmail(m.profile.email, {
    redirectTo: `${await origin()}/auth/confirm?weiter=${encodeURIComponent("/passwort-setzen")}`,
  });
  if (error) {
    if (error.status === 429) return { error: "employees.errors.rateLimited" };
    console.error("Einladung erneut senden fehlgeschlagen", error.code, error.message);
    return { error: "common.unexpectedError" };
  }
  await m.admin.rpc("svc_mark_invited", { p_actor: m.ctx.user.id, p_profile: profileId });
  await writeAudit({ action: "auth.invited", actorId: m.ctx.user.id, companyId: m.ctx.companyId, targetTable: "profiles", targetId: profileId });
  refresh(await employeeOf(m.admin, profileId));
  return { success: "employees.account.invited", email: m.profile.email };
}

/**
 * Konto sperren oder entsperren. Gesperrt verliert die Person sofort jeden Zugriff (die
 * Datenbank prüft bei jeder Abfrage); Supabase Auth stellt zusätzlich keine neuen Tokens aus.
 */
export async function setAccountActive(profileId: string, active: boolean): Promise<EmployeeFormState> {
  const m = await managedAccount(profileId);
  if ("error" in m) return { error: m.error };
  const { error } = await m.admin.rpc("svc_set_account_active", { p_actor: m.ctx.user.id, p_profile: profileId, p_active: active });
  if (error) return { error: mapError(error) };
  const { error: banError } = await m.admin.auth.admin.updateUserById(profileId, { ban_duration: active ? "none" : "876000h" });
  if (banError) console.error("Sperre in Supabase Auth fehlgeschlagen", banError.code, banError.message);
  refresh(await employeeOf(m.admin, profileId));
  return { success: active ? "employees.account.unlocked" : "employees.account.locked" };
}
