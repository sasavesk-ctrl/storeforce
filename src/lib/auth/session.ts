import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { canSeeModule, highestRole, ROLES, type Assignment, type ModulePermission, type Role } from "./roles";

export type SupportAccess = {
  sessionId: string;
  companyId: string;
  companyName: string;
  logoPath: string | null;
  until: string;
};

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  isPlatformAdmin: boolean;
  isCompanyAdmin: boolean;
  companyId: string | null;
  companyName: string | null;
  logoPath: string | null;
  mustChangePassword: boolean;
  /** Laufender Support-Zugriff des Platform Admins (nur lesen, E55) */
  support: SupportAccess | null;
  /** Aktive Zuständigkeiten (Rolle × Knoten), höchste Rolle zuerst */
  assignments: Assignment[];
  /** Gewählter Bereich (Knoten-ID) aus dem Bereichswähler */
  scopeNodeId: string | null;
};

type SessionState =
  | { kind: "anonymous" }
  | { kind: "blocked"; reason: "deactivated" | "no_profile" }
  | { kind: "ok"; user: SessionUser };

type CompanyRow = { name: string; status: string; logo_path: string | null };

/** Laufender Support-Zugriff, sofern die Freigabe noch gilt (die Datenbank prüft zusätzlich). */
async function loadSupport(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase
    .from("support_sessions")
    .select("id, company_id, support_grants(valid_until, revoked_at), companies(name, logo_path)")
    .eq("platform_admin_id", userId)
    .is("ended_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data?.support_grants || !data.companies) return null;
  const grant = data.support_grants;
  if (grant.revoked_at || new Date(grant.valid_until) <= new Date()) return null;
  return {
    sessionId: data.id,
    companyId: data.company_id,
    companyName: data.companies.name,
    logoPath: data.companies.logo_path,
    until: grant.valid_until,
  } satisfies SupportAccess;
}

/**
 * Liest den angemeldeten Benutzer samt Profil, einmal pro Request.
 * getUser() prüft das Token bei Supabase (nicht nur das Cookie).
 */
export const getSessionState = cache(async (): Promise<SessionState> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { kind: "anonymous" };

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, email, full_name, status, is_platform_admin, company_id, must_change_password, scope_unit_id, scope_location_id, companies(name, status, logo_path)",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return { kind: "blocked", reason: "no_profile" };

  // Solange das Passwort geändert werden muss, liefert die Datenbank den Mandanten nicht aus (E18).
  const company = profile.companies as CompanyRow | null;
  const companyBlocked =
    !profile.is_platform_admin && !profile.must_change_password && (!company || company.status !== "active");
  if (profile.status !== "active" || companyBlocked) return { kind: "blocked", reason: "deactivated" };

  // Zuständigkeiten (nur Mandanten-Benutzer mit freigeschaltetem Konto)
  let assignments: Assignment[] = [];
  if (!profile.is_platform_admin && !profile.must_change_password) {
    const { data } = await supabase.rpc("my_role_nodes");
    assignments = (data ?? []).map((r) => ({
      id: r.id,
      role: r.role as Role,
      kind: r.kind as Assignment["kind"],
      nodeId: r.node_id,
      nodeName: r.node_name,
      path: r.path,
    }));
  }
  const isCompanyAdmin = assignments.some((a) => a.role === "company_admin");

  return {
    kind: "ok",
    user: {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      isPlatformAdmin: profile.is_platform_admin,
      isCompanyAdmin,
      companyId: profile.company_id,
      companyName: company?.name ?? null,
      logoPath: company?.logo_path ?? null,
      mustChangePassword: profile.must_change_password,
      support: profile.is_platform_admin ? await loadSupport(supabase, profile.id) : null,
      assignments,
      scopeNodeId: profile.scope_location_id ?? profile.scope_unit_id ?? null,
    },
  };
});

/** Startseite nach dem Login je nach höchster Rolle (Block 5, E32). */
export function homePathFor(user: Pick<SessionUser, "isPlatformAdmin" | "mustChangePassword" | "assignments">) {
  if (user.mustChangePassword) return "/passwort-setzen";
  if (user.isPlatformAdmin) return "/plattform";
  const role = highestRole(user.assignments);
  if (role === "shop_manager") return "/planung";
  if (!role || role === "shop_employee") return "/meine-schichten";
  return "/dashboard";
}

/** Eigene Rollenbezeichnungen des Unternehmens (E9); fehlende = Standard aus den Texten. */
export const getRoleLabels = cache(async (companyId: string): Promise<Partial<Record<Role, string>>> => {
  const supabase = await createClient();
  const { data } = await supabase.from("role_labels").select("role, label").eq("company_id", companyId);
  return Object.fromEntries((data ?? []).filter((r) => ROLES.includes(r.role as Role)).map((r) => [r.role, r.label]));
});

/**
 * Für alle geschützten Seiten und Server Actions.
 * Leitet um, wenn niemand angemeldet, der Zugang gesperrt oder das Passwort zu ändern ist.
 */
export async function requireUser(options: { allowPasswordChange?: boolean } = {}) {
  const state = await getSessionState();
  if (state.kind === "anonymous") redirect("/login");
  if (state.kind === "blocked") redirect(`/abmelden?grund=${state.reason === "deactivated" ? "gesperrt" : "kein-profil"}`);
  if (state.user.mustChangePassword && !options.allowPasswordChange) redirect("/passwort-setzen");
  return state.user;
}

/** Wessen Unternehmensdaten angezeigt werden, und ob nur gelesen werden darf. */
export type CompanyContext = {
  user: SessionUser;
  companyId: string;
  companyName: string;
  logoPath: string | null;
  isCompanyAdmin: boolean;
  /** Support-Zugriff: alles sehen, nichts ändern (E55) */
  readOnly: boolean;
  assignments: Assignment[];
};

/**
 * Mandanten-App: Benutzer des Unternehmens oder Platform Admin mit laufendem Support-Zugriff.
 */
export async function requireCompanyContext(): Promise<CompanyContext> {
  const user = await requireUser();
  if (user.isPlatformAdmin) {
    if (!user.support) redirect("/plattform");
    return {
      user,
      companyId: user.support.companyId,
      companyName: user.support.companyName,
      logoPath: user.support.logoPath,
      isCompanyAdmin: false,
      readOnly: true,
      assignments: [],
    };
  }
  return {
    user,
    companyId: user.companyId!,
    companyName: user.companyName ?? "",
    logoPath: user.logoPath,
    isCompanyAdmin: user.isCompanyAdmin,
    readOnly: false,
    assignments: user.assignments,
  };
}

/** Mandanten-Seite mit Modulrecht (Block 5): ohne Recht → „Kein Zugriff“. */
export async function requireModule(permission: ModulePermission) {
  const ctx = await requireCompanyContext();
  if (!canSeeModule(permission, ctx.assignments, ctx.readOnly)) redirect("/kein-zugriff");
  return ctx;
}

/** Administration: Company Admin oder Support (nur lesen). */
export async function requireCompanyAdminContext() {
  const ctx = await requireCompanyContext();
  if (!ctx.isCompanyAdmin && !ctx.readOnly) redirect("/kein-zugriff");
  return ctx;
}

/** Für schreibende Abläufe der Administration: nur der Company Admin selbst. */
export async function requireCompanyAdmin() {
  const user = await requireUser();
  if (user.isPlatformAdmin || !user.isCompanyAdmin || !user.companyId) redirect("/kein-zugriff");
  return user;
}

/** Nur Platform Admins (Plattformbereich). */
export async function requirePlatformAdmin() {
  const user = await requireUser();
  if (!user.isPlatformAdmin) redirect("/kein-zugriff");
  return user;
}

