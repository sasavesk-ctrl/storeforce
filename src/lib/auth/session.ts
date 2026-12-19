import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  isPlatformAdmin: boolean;
  companyId: string | null;
  companyName: string | null;
  mustChangePassword: boolean;
};

type SessionState =
  | { kind: "anonymous" }
  | { kind: "blocked"; reason: "deactivated" | "no_profile" }
  | { kind: "ok"; user: SessionUser };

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
    .select("id, email, full_name, status, is_platform_admin, company_id, must_change_password, companies(name, status)")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return { kind: "blocked", reason: "no_profile" };
  // Ist der Mandant gesperrt, liefert die Datenbank (RLS) ihn gar nicht mehr aus.
  const company = profile.companies as { name: string; status: string } | null;
  const companyBlocked = !profile.is_platform_admin && (!company || company.status !== "active");
  if (profile.status !== "active" || companyBlocked) return { kind: "blocked", reason: "deactivated" };

  return {
    kind: "ok",
    user: {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      isPlatformAdmin: profile.is_platform_admin,
      companyId: profile.company_id,
      companyName: company?.name ?? null,
      mustChangePassword: profile.must_change_password,
    },
  };
});

/** Startseite nach dem Login (E32). Rollenabhängige Startseiten folgen mit Etappe 2/7. */
export function homePathFor(user: Pick<SessionUser, "isPlatformAdmin">) {
  return user.isPlatformAdmin ? "/plattform" : "/dashboard";
}

/**
 * Für alle geschützten Seiten und Server Actions.
 * Leitet um, wenn niemand angemeldet oder der Zugang gesperrt ist.
 */
export async function requireUser() {
  const state = await getSessionState();
  if (state.kind === "anonymous") redirect("/login");
  if (state.kind === "blocked") redirect(`/abmelden?grund=${state.reason === "deactivated" ? "gesperrt" : "kein-profil"}`);
  return state.user;
}

/** Nur Mandanten-Benutzer (die Mandanten-App ist nichts für Platform Admins). */
export async function requireCompanyUser() {
  const user = await requireUser();
  if (user.isPlatformAdmin) redirect("/plattform");
  return user;
}

/** Nur Platform Admins (Plattformbereich). */
export async function requirePlatformAdmin() {
  const user = await requireUser();
  if (!user.isPlatformAdmin) redirect("/kein-zugriff");
  return user;
}
