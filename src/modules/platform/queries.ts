import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePlatformAdmin } from "@/lib/auth/session";

/*
 * Verwaltungsdaten für den Plattformbereich (E6): Unternehmen, Status, Anzahl Benutzer,
 * Company Admins und Freigaben. Keine weiteren Mandantendaten.
 * Profile liest nur der Server (Service-Key), und erst nach der Prüfung „ist Platform Admin“.
 */

export type GrantRow = {
  id: string;
  valid_from: string;
  valid_until: string;
  reason: string | null;
  revoked_at: string | null;
  granted_by_name: string | null;
};

export function grantIsActive(g: Pick<GrantRow, "valid_from" | "valid_until" | "revoked_at">, now = new Date()) {
  return !g.revoked_at && new Date(g.valid_from) <= now && new Date(g.valid_until) > now;
}

export async function listCompanies() {
  await requirePlatformAdmin();
  const supabase = await createClient();
  const admin = createAdminClient();

  const [{ data: companies }, { data: profiles }, { data: admins }, { data: grants }] = await Promise.all([
    supabase.from("companies").select("id, name, status, created_at").order("name"),
    admin.from("profiles").select("company_id, status").not("company_id", "is", null),
    admin.from("role_assignments").select("company_id, created_at, profiles!role_assignments_profile_id_fkey(email)").eq("role", "company_admin").is("deleted_at", null).order("created_at"),
    supabase.from("support_grants").select("company_id, valid_from, valid_until, revoked_at"),
  ]);

  return (companies ?? []).map((c) => {
    const activeUsers = (profiles ?? []).filter((p) => p.company_id === c.id && p.status === "active").length;
    const firstAdmin = (admins ?? []).find((a) => a.company_id === c.id)?.profiles?.email ?? null;
    const grant = (grants ?? []).find((g) => g.company_id === c.id && grantIsActive(g));
    return { ...c, activeUsers, firstAdmin, grantUntil: grant?.valid_until ?? null };
  });
}

export async function getCompanyDetail(id: string) {
  await requirePlatformAdmin();
  const supabase = await createClient();
  const admin = createAdminClient();

  const { data: company } = await supabase.from("companies").select("id, name, status, created_at").eq("id", id).maybeSingle();
  if (!company) return null;

  const [{ data: admins }, { data: grants }, { data: sessions }, { count: activeUsers }] = await Promise.all([
    admin
      .from("role_assignments")
      .select("profiles!role_assignments_profile_id_fkey(id, full_name, email, status, must_change_password, temp_password_expires_at)")
      .eq("company_id", id)
      .eq("role", "company_admin")
      .is("deleted_at", null)
      .order("created_at"),
    admin
      .from("support_grants")
      .select("id, valid_from, valid_until, reason, revoked_at, granted_by:profiles!support_grants_granted_by_fkey(full_name)")
      .eq("company_id", id)
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("support_sessions")
      .select("id, started_at, ended_at, admin:profiles!support_sessions_platform_admin_id_fkey(full_name)")
      .eq("company_id", id)
      .order("started_at", { ascending: false })
      .limit(20),
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("company_id", id).eq("status", "active"),
  ]);

  // Letzte Anmeldung aus Supabase Auth (für die Regel „Passwort erneuern nur vor der ersten Anmeldung“)
  const adminProfiles = (admins ?? []).map((a) => a.profiles).filter((p) => !!p);
  const withSignIn = await Promise.all(
    adminProfiles.map(async (p) => {
      const { data } = await admin.auth.admin.getUserById(p.id);
      return { ...p, lastSignInAt: data.user?.last_sign_in_at ?? null };
    }),
  );

  return {
    company,
    activeUsers: activeUsers ?? 0,
    admins: withSignIn,
    grants: (grants ?? []).map((g) => ({ ...g, granted_by_name: g.granted_by?.full_name ?? null })) as GrantRow[],
    sessions: (sessions ?? []).map((s) => ({ id: s.id, started_at: s.started_at, ended_at: s.ended_at, adminName: s.admin?.full_name ?? null })),
  };
}
