"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireCompanyAdmin } from "@/lib/auth/session";
import { isSupportGrantHours } from "@/lib/auth/temp-password";
import { ROLES, type Role } from "@/lib/auth/roles";
import { LOGO_BUCKET, LOGO_MAX_BYTES, LOGO_TYPES, sniffImageType } from "@/lib/logo";

export type AdminFormState = { error?: string; success?: string } | undefined;

/*
 * Schreibende Abläufe der Administration. Sie laufen mit dem Konto des Company Admins,
 * damit die Datenbank (RLS, Funktionen) die Berechtigung selbst prüft. Im Support-Zugriff
 * lehnt requireCompanyAdmin() ab, und die Datenbank würde es ebenfalls verweigern (E55).
 */

export async function updateCompanyName(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const user = await requireCompanyAdmin();
  const parsed = z.string().trim().min(1).max(200).safeParse(formData.get("name"));
  if (!parsed.success) return { error: "platform.detail.nameInvalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("companies").update({ name: parsed.data }).eq("id", user.companyId!);
  if (error) return { error: "common.unexpectedError" };
  revalidatePath("/", "layout");
  return { success: "common.saved" };
}

/** Sollarbeitszeit pro Woche für 100 % (Block 3), Grundlage der Sollzeit pro Mitarbeiter */
export async function saveWeeklyHours(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireCompanyAdmin();
  const parsed = z
    .string()
    .trim()
    .transform((v) => Number(v.replace(",", ".")))
    .pipe(z.number().min(1).max(60).multipleOf(0.1))
    .safeParse(formData.get("hours"));
  if (!parsed.success) return { error: "administration.weeklyHours.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_weekly_hours", { p_hours: parsed.data });
  if (error) return { error: error.code === "42501" ? "employees.errors.forbidden" : "common.unexpectedError" };
  revalidatePath("/administration");
  revalidatePath("/mitarbeiter", "layout");
  return { success: "common.saved" };
}

export async function uploadLogo(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const user = await requireCompanyAdmin();
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "administration.logo.missing" };
  if (file.size > LOGO_MAX_BYTES) return { error: "administration.logo.tooLarge" };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type || !LOGO_TYPES[type]) return { error: "administration.logo.wrongType" };

  const supabase = await createClient();
  const { data: company } = await supabase.from("companies").select("logo_path").eq("id", user.companyId!).single();
  const path = `${user.companyId}/logo-${Date.now()}.${LOGO_TYPES[type]}`;
  const { error: uploadError } = await supabase.storage.from(LOGO_BUCKET).upload(path, bytes, { contentType: type, upsert: false });
  if (uploadError) {
    console.error("Logo hochladen fehlgeschlagen", uploadError.message);
    return { error: "common.unexpectedError" };
  }
  const { error } = await supabase.from("companies").update({ logo_path: path }).eq("id", user.companyId!);
  if (error) {
    await supabase.storage.from(LOGO_BUCKET).remove([path]);
    return { error: "common.unexpectedError" };
  }
  if (company?.logo_path) await supabase.storage.from(LOGO_BUCKET).remove([company.logo_path]);
  revalidatePath("/", "layout");
  return { success: "administration.logo.uploaded" };
}

export async function removeLogo(): Promise<AdminFormState> {
  const user = await requireCompanyAdmin();
  const supabase = await createClient();
  const { data: company } = await supabase.from("companies").select("logo_path").eq("id", user.companyId!).single();
  if (!company?.logo_path) return { success: "administration.logo.removed" };
  const { error } = await supabase.from("companies").update({ logo_path: null }).eq("id", user.companyId!);
  if (error) return { error: "common.unexpectedError" };
  await supabase.storage.from(LOGO_BUCKET).remove([company.logo_path]);
  revalidatePath("/", "layout");
  return { success: "administration.logo.removed" };
}

export async function grantSupport(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireCompanyAdmin();
  const hours = Number(formData.get("hours"));
  if (!isSupportGrantHours(hours)) return { error: "support.invalidDuration" };
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 200);
  const supabase = await createClient();
  const { error } = await supabase.rpc("grant_support_access", { p_hours: hours, p_reason: reason || undefined });
  if (error) return { error: error.hint === "grant_active" ? "support.alreadyActive" : "common.unexpectedError" };
  revalidatePath("/administration");
  return { success: "support.granted" };
}

export async function revokeSupport(grantId: string): Promise<AdminFormState> {
  await requireCompanyAdmin();
  if (!z.string().uuid().safeParse(grantId).success) return { error: "common.unexpectedError" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_support_grant", { p_grant: grantId });
  if (error) return { error: "common.unexpectedError" };
  revalidatePath("/administration");
  return { success: "support.revoked" };
}

// Rollenbezeichnungen (E9): leer = Standardbezeichnung --------------------------------
export async function saveRoleLabels(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const user = await requireCompanyAdmin();
  const supabase = await createClient();
  const set: { company_id: string; role: Role; label: string }[] = [];
  const reset: Role[] = [];
  for (const role of ROLES) {
    const value = String(formData.get(role) ?? "").trim();
    if (value.length > 60) return { error: "administration.roleLabels.tooLong" };
    if (value) set.push({ company_id: user.companyId!, role, label: value });
    else reset.push(role);
  }
  if (set.length) {
    const { error } = await supabase.from("role_labels").upsert(set);
    if (error) return { error: "common.unexpectedError" };
  }
  if (reset.length) {
    const { error } = await supabase.from("role_labels").delete().eq("company_id", user.companyId!).in("role", reset);
    if (error) return { error: "common.unexpectedError" };
  }
  revalidatePath("/", "layout");
  return { success: "common.saved" };
}

// Ebenentypen ----------------------------------------------------------------------
const levelName = z.string().trim().min(1).max(60);

function levelError(error: { code?: string }) {
  return error.code === "23505" ? "administration.levelTypes.taken" : "common.unexpectedError";
}

export async function addLevelType(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const user = await requireCompanyAdmin();
  const parsed = levelName.safeParse(formData.get("name"));
  if (!parsed.success) return { error: "administration.levelTypes.invalid" };
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("level_types")
    .select("sort")
    .eq("company_id", user.companyId!)
    .order("sort", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("level_types").insert({ company_id: user.companyId!, name: parsed.data, sort: (last?.sort ?? 0) + 1 });
  if (error) return { error: levelError(error) };
  revalidatePath("/administration");
  revalidatePath("/organisation");
  return { success: "administration.levelTypes.added" };
}

export async function renameLevelType(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireCompanyAdmin();
  const parsed = z.object({ id: z.guid(), name: levelName }).safeParse({ id: formData.get("id"), name: formData.get("name") });
  if (!parsed.success) return { error: "administration.levelTypes.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("level_types").update({ name: parsed.data.name }).eq("id", parsed.data.id);
  if (error) return { error: levelError(error) };
  revalidatePath("/administration");
  revalidatePath("/organisation");
  return { success: "common.saved" };
}

export async function setLevelTypeActive(id: string, active: boolean): Promise<AdminFormState> {
  await requireCompanyAdmin();
  if (!z.guid().safeParse(id).success) return { error: "administration.levelTypes.invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("level_types").update({ active }).eq("id", id);
  if (error) return { error: "common.unexpectedError" };
  revalidatePath("/administration");
  revalidatePath("/organisation");
  return { success: active ? "administration.levelTypes.reactivated" : "administration.levelTypes.deactivated" };
}

/** Reihenfolge: mit dem Nachbarn tauschen */
export async function moveLevelType(id: string, direction: "up" | "down"): Promise<AdminFormState> {
  const user = await requireCompanyAdmin();
  const supabase = await createClient();
  const { data: list } = await supabase.from("level_types").select("id, sort").eq("company_id", user.companyId!).order("sort");
  const items = list ?? [];
  const i = items.findIndex((l) => l.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= items.length) return undefined;
  const reordered = [...items];
  [reordered[i], reordered[j]] = [reordered[j], reordered[i]];
  for (const [index, item] of reordered.entries()) {
    if (item.sort === index + 1) continue;
    const { error } = await supabase.from("level_types").update({ sort: index + 1 }).eq("id", item.id);
    if (error) return { error: "common.unexpectedError" };
  }
  revalidatePath("/administration");
  return undefined;
}
