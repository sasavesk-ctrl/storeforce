"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth/session";
import { writeAudit } from "@/lib/audit";
import { safeInternalPath } from "@/lib/safe-redirect";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { employeeBlocksLogin, isTempPasswordExpired } from "@/lib/auth/temp-password";

export type FormState = { error?: string; success?: string; email?: string } | undefined;

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "");
  const parsed = loginSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: "auth.login.invalid", email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  // Gesperrte Konten (Etappe 3) lehnt Supabase Auth selbst ab
  if (error?.code === "user_banned") return { error: "auth.login.deactivated", email };
  if (error || !data.user) return { error: "auth.login.invalid", email };

  // Zugang prüfen: Profil vorhanden, Konto und Mandant aktiv, Mitarbeiter nicht ausgetreten (E69).
  const admin = createAdminClient();
  const [{ data: profile }, { data: employee }] = await Promise.all([
    admin
      .from("profiles")
      .select("status, is_platform_admin, company_id, must_change_password, temp_password_expires_at, companies(status)")
      .eq("id", data.user.id)
      .maybeSingle(),
    admin.from("employees").select("active, exit_date").eq("profile_id", data.user.id).maybeSingle(),
  ]);

  let blocked: string | null = null;
  if (!profile) blocked = "auth.login.noProfile";
  else if (
    profile.status !== "active" ||
    (!profile.is_platform_admin && profile.companies?.status !== "active") ||
    (employee && employeeBlocksLogin(employee.active, employee.exit_date))
  )
    blocked = "auth.login.deactivated";
  else if (profile.must_change_password && isTempPasswordExpired(profile.temp_password_expires_at))
    blocked = "auth.login.tempExpired";

  if (blocked || !profile) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: blocked ?? "auth.login.noProfile", email };
  }

  await writeAudit({
    action: "auth.sign_in",
    actorId: data.user.id,
    companyId: profile.company_id,
    targetTable: "profiles",
    targetId: data.user.id,
  });
  // Mit temporärem Passwort führt jeder Weg zuerst zum eigenen Passwort (E18).
  if (profile.must_change_password) redirect("/passwort-setzen");
  // „/“ leitet je nach Rolle zur passenden Startseite weiter.
  redirect(safeInternalPath(formData.get("weiter"), "/"));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?grund=abgemeldet");
}

const emailSchema = z.string().trim().toLowerCase().email();

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { error: "auth.invalidEmail", email: String(formData.get("email") ?? "") };

  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${origin}/auth/confirm?weiter=${encodeURIComponent("/passwort-setzen")}`,
  });
  if (error?.code === "over_email_send_rate_limit" || error?.status === 429) {
    return { error: "auth.forgot.rateLimited", email: parsed.data };
  }
  if (error) console.error("Passwort-Reset fehlgeschlagen", error.code, error.message);

  // Immer dieselbe Antwort, damit niemand herausfinden kann, welche Adressen existieren.
  return { success: "auth.forgot.sent" };
}

export async function setNewPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser({ allowPasswordChange: true });
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < MIN_PASSWORD_LENGTH) return { error: "auth.setPassword.tooShort" };
  if (password !== confirm) return { error: "auth.setPassword.mismatch" };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "auth.setPassword.same" };
    if (error.code === "weak_password") return { error: "auth.setPassword.weak" };
    console.error("Passwort setzen fehlgeschlagen", error.code, error.message);
    return { error: "common.unexpectedError" };
  }

  const { error: clearError } = await createAdminClient().rpc("svc_clear_temp_password", { p_profile: user.id });
  if (clearError) {
    console.error("Änderungszwang aufheben fehlgeschlagen", clearError.message);
    return { error: "common.unexpectedError" };
  }
  await writeAudit({
    action: "auth.password_changed",
    actorId: user.id,
    companyId: user.companyId,
    targetTable: "profiles",
    targetId: user.id,
  });

  redirect("/");
}
