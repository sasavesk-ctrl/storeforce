"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth/session";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { writeAudit } from "@/lib/audit";
import { supabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type PasswordState = { error?: string; success?: string } | undefined;

/**
 * Eigenes Passwort ändern (Block 3). Das bisherige Passwort wird geprüft, mit einer separaten,
 * nicht gespeicherten Anmeldung, damit niemand an einem offenen Gerät das Passwort ändern kann.
 */
export async function changeOwnPassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < MIN_PASSWORD_LENGTH) return { error: "auth.setPassword.tooShort" };
  if (password !== confirm) return { error: "auth.setPassword.mismatch" };

  const { url, key } = supabaseEnv();
  const check = createPlainClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: wrong } = await check.auth.signInWithPassword({ email: user.email, password: current });
  if (wrong) return { error: "profile.password.currentWrong" };
  await check.auth.signOut({ scope: "local" });

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "auth.setPassword.same" };
    if (error.code === "weak_password") return { error: "auth.setPassword.weak" };
    console.error("Passwort ändern fehlgeschlagen", error.code, error.message);
    return { error: "common.unexpectedError" };
  }
  await writeAudit({ action: "auth.password_changed", actorId: user.id, companyId: user.companyId, targetTable: "profiles", targetId: user.id });
  return { success: "profile.password.changed" };
}
