import {
  Building2,
  CalendarCheck,
  CalendarRange,
  LayoutDashboard,
  Network,
  Settings,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";

/**
 * Modul-Register (Block 5, Erweiterbarkeit): Jedes Modul meldet hier seine
 * Navigationseinträge an. Neue Module (Ferien, Absenzen, Zeiterfassung …) kommen
 * als weiterer Eintrag dazu, ohne bestehende Module zu ändern.
 *
 * `permission` ist das Recht, das ein Benutzer für den Eintrag braucht. Die Prüfung
 * gegen Rolle × Knoten folgt in Etappe 2; bis dahin sehen Mandanten-Benutzer alle Einträge.
 */
export type ModuleEntry = {
  id: string;
  labelKey: string; // Schlüssel unter "nav" in messages/de.json
  /** Kürzere Beschriftung für die Tab-Leiste auf dem Smartphone */
  shortLabelKey?: string;
  href: string;
  icon: LucideIcon;
  permission: string;
  /** Erscheint in der Tab-Leiste auf dem Smartphone (max. 4 + „Mehr“). */
  mobile?: boolean;
  /** Gruppe in der Seitenleiste */
  group: "main" | "manage";
};

export const companyModules: ModuleEntry[] = [
  { id: "dashboard", labelKey: "dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "dashboard.view", mobile: true, group: "main" },
  { id: "planung", labelKey: "planning", shortLabelKey: "planningShort", href: "/planung", icon: CalendarRange, permission: "planning.view", mobile: true, group: "main" },
  { id: "meine-schichten", labelKey: "myShifts", shortLabelKey: "myShiftsShort", href: "/meine-schichten", icon: CalendarCheck, permission: "own_shifts.view", mobile: true, group: "main" },
  { id: "mitarbeiter", labelKey: "employees", shortLabelKey: "employeesShort", href: "/mitarbeiter", icon: Users, permission: "employees.view", mobile: true, group: "main" },
  { id: "standorte", labelKey: "locations", href: "/standorte", icon: Store, permission: "locations.view", group: "manage" },
  { id: "organisation", labelKey: "organisation", href: "/organisation", icon: Network, permission: "organisation.view", group: "manage" },
  { id: "administration", labelKey: "administration", href: "/administration", icon: Settings, permission: "company.admin", group: "manage" },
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
  mandanten: 1,
};

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
