"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { generateTempPassword } from "@/lib/auth/temp-password";
import { writeAudit } from "@/lib/audit";

export type PlatformFormState =
  | { error?: string; success?: string; tempPassword?: string; email?: string; companyId?: string; values?: Record<string, string> }
  | undefined;

const createSchema = z.object({
  companyName: z.string().trim().min(1).max(200),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email(),
});

/**
 * Unternehmen mit erstem Company Admin anlegen (E5, E58).
 * Das temporäre Passwort wird nur in der Antwort zurückgegeben und nirgends gespeichert.
 */
export async function createCompany(_prev: PlatformFormState, formData: FormData): Promise<PlatformFormState> {
  const actor = await requirePlatformAdmin();
  const values = {
    companyName: String(formData.get("companyName") ?? ""),
    firstName: String(formData.get("firstName") ?? ""),
    lastName: String(formData.get("lastName") ?? ""),
    email: String(formData.get("email") ?? ""),
  };
  const parsed = createSchema.safeParse(values);
  if (!parsed.success) return { error: "platform.create.invalid", values };
  const { companyName, firstName, lastName, email } = parsed.data;
  const fullName = `${firstName} ${lastName}`;

  const admin = createAdminClient();
  const tempPassword = generateTempPassword();
  const { data: created, error: userError } = await admin.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (userError || !created.user) {
    if (userError?.code === "email_exists" || userError?.status === 422) return { error: "platform.create.emailExists", values };
    console.error("Konto anlegen fehlgeschlagen", userError?.code, userError?.message);
    return { error: "common.unexpectedError", values };
  }

  const { data: companyId, error } = await admin.rpc("svc_create_company", {
    p_actor: actor.id,
    p_name: companyName,
    p_admin_id: created.user.id,
    p_admin_name: fullName,
    p_admin_email: email,
  });
  if (error || !companyId) {
    // Konto wieder entfernen, damit kein Login ohne Unternehmen zurückbleibt
    await admin.auth.admin.deleteUser(created.user.id);
    console.error("Unternehmen anlegen fehlgeschlagen", error?.message);
    return { error: "common.unexpectedError", values };
  }

  revalidatePath("/plattform");
  return { success: "platform.create.done", tempPassword, email, companyId };
}

const renameSchema = z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(200) });

export async function renameCompany(_prev: PlatformFormState, formData: FormData): Promise<PlatformFormState> {
  await requirePlatformAdmin();
  const parsed = renameSchema.safeParse({ id: formData.get("id"), name: formData.get("name") });
  if (!parsed.success) return { error: "platform.detail.nameInvalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("companies").update({ name: parsed.data.name }).eq("id", parsed.data.id);
  if (error) return { error: "common.unexpectedError" };
  revalidatePath(`/plattform/mandanten/${parsed.data.id}`);
  return { success: "common.saved" };
}

/** Sperren oder freischalten. Gesperrte Unternehmen verlieren sofort jeden Zugriff (RLS). */
export async function setCompanyStatus(id: string, status: "active" | "suspended") {
  await requirePlatformAdmin();
  if (!z.string().uuid().safeParse(id).success) return { error: "common.unexpectedError" };
  const supabase = await createClient();
  const { error } = await supabase.from("companies").update({ status }).eq("id", id);
  if (error) return { error: "common.unexpectedError" };
  revalidatePath(`/plattform/mandanten/${id}`);
  revalidatePath("/plattform");
  return { success: status === "suspended" ? "platform.detail.suspended" : "platform.detail.reactivated" };
}

/**
 * Neues temporäres Passwort für einen Company Admin, aber nur solange er sich noch nie
 * angemeldet hat (E58). Danach hat der Platform Admin keinen Zugang ohne Freigabe.
 */
export async function renewTempPassword(companyId: string, profileId: string): Promise<PlatformFormState> {
  const actor = await requirePlatformAdmin();
  const ids = z.array(z.string().uuid()).safeParse([companyId, profileId]);
  if (!ids.success) return { error: "common.unexpectedError" };

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, email, company_id, role_assignments!role_assignments_profile_id_fkey(role, deleted_at)")
    .eq("id", profileId)
    .eq("company_id", companyId)
    .maybeSingle();
  const isAdmin = profile?.role_assignments?.some((r) => r.role === "company_admin" && !r.deleted_at);
  if (!profile || !isAdmin) return { error: "common.unexpectedError" };

  const { data: authUser } = await admin.auth.admin.getUserById(profileId);
  if (!authUser.user || authUser.user.last_sign_in_at) return { error: "platform.detail.renewNotAllowed" };

  const tempPassword = generateTempPassword();
  const { error } = await admin.auth.admin.updateUserById(profileId, { password: tempPassword });
  if (error) return { error: "common.unexpectedError" };
  await admin.rpc("svc_mark_temp_password", { p_actor: actor.id, p_profile: profileId });
  await writeAudit({
    action: "auth.temp_password_issued",
    actorId: actor.id,
    companyId,
    targetTable: "profiles",
    targetId: profileId,
  });
  revalidatePath(`/plattform/mandanten/${companyId}`);
  return { success: "platform.detail.renewed", tempPassword, email: profile.email };
}

/** Support-Zugriff starten (nur mit aktiver Freigabe, die Datenbank prüft). */
export async function startSupport(companyId: string) {
  await requirePlatformAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("start_support_session", { p_company: companyId });
  if (error) return { error: error.hint === "no_grant" ? "support.noGrant" : "common.unexpectedError" };
  redirect("/dashboard");
}

export async function endSupport() {
  await requirePlatformAdmin();
  const supabase = await createClient();
  await supabase.rpc("end_support_session");
  redirect("/plattform");
}
