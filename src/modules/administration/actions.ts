"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireCompanyAdmin } from "@/lib/auth/session";
import { isSupportGrantHours } from "@/lib/auth/temp-password";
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
