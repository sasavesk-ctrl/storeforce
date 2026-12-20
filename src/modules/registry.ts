import type { ModulePermission } from "@/lib/auth/roles";
import {
  Building2,
  CalendarCheck,
  CalendarRange,
  LayoutDashboard,
  Network,
  Settings,
  Store,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

/**
 * Modul-Register (Block 5, Erweiterbarkeit): Jedes Modul meldet hier seine
 * Navigationseinträge an. Neue Module (Ferien, Absenzen, Zeiterfassung …) kommen
 * als weiterer Eintrag dazu, ohne bestehende Module zu ändern.
 *
 * `permission` ist das Recht, das ein Benutzer für den Eintrag braucht (Rolle × Knoten,
 * siehe canSeeModule). Jede Seite prüft es zusätzlich selbst, die Datenbank sowieso.
 */
export type ModuleEntry = {
  id: string;
  labelKey: string; // Schlüssel unter "nav" in messages/de.json
  /** Kürzere Beschriftung für die Tab-Leiste auf dem Smartphone */
  shortLabelKey?: string;
  href: string;
  icon: LucideIcon;
  permission: ModulePermission;
  /** Erscheint in der Tab-Leiste auf dem Smartphone (max. 4 + „Mehr“). */
  mobile?: boolean;
  /** Gruppe in der Seitenleiste */
  group: "main" | "manage";
};

export const companyModules: ModuleEntry[] = [
  { id: "dashboard", labelKey: "dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "lead", mobile: true, group: "main" },
  { id: "planung", labelKey: "planning", shortLabelKey: "planningShort", href: "/planung", icon: CalendarRange, permission: "plan.view", mobile: true, group: "main" },
  { id: "meine-schichten", labelKey: "myShifts", shortLabelKey: "myShiftsShort", href: "/meine-schichten", icon: CalendarCheck, permission: "always", mobile: true, group: "main" },
  { id: "mitarbeiter", labelKey: "employees", shortLabelKey: "employeesShort", href: "/mitarbeiter", icon: Users, permission: "employee.view", mobile: true, group: "main" },
  { id: "standorte", labelKey: "locations", href: "/standorte", icon: Store, permission: "location.view", group: "manage" },
  { id: "organisation", labelKey: "organisation", href: "/organisation", icon: Network, permission: "org.view", group: "manage" },
  { id: "administration", labelKey: "administration", href: "/administration", icon: Settings, permission: "settings.manage", group: "manage" },
  { id: "profil", labelKey: "profile", href: "/profil", icon: UserRound, permission: "always", mobile: true, group: "manage" },
];

export const platformModules: ModuleEntry[] = [
  { id: "mandanten", labelKey: "companies", href: "/plattform", icon: Building2, permission: "platform.admin", mobile: true, group: "main" },
];

/** Etappe, in der ein Modul umgesetzt wird (für die Platzhalterseiten). */
export const moduleStage: Record<string, number> = {
  dashboard: 7,
  planung: 5,
  "meine-schichten": 7,
  mitarbeiter: 3,
  standorte: 4,
  organisation: 2,
  administration: 1,
  profil: 3,
  mandanten: 1,
};

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
