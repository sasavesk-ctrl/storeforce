/*
 * Rollen und Rechte (Block 2, E9). Spiegelt app.role_permissions und app.role_rank in der
 * Datenbank. Die Datenbank prüft verbindlich; hier steuern wir nur, was die Oberfläche anzeigt.
 */

export const ROLES = ["company_admin", "sales_manager", "regional_manager", "shop_manager", "shop_employee"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_RANK: Record<Role, number> = {
  company_admin: 50,
  sales_manager: 40,
  regional_manager: 30,
  shop_manager: 20,
  shop_employee: 10,
};

export type Action =
  | "org.view"
  | "org.manage"
  | "location.manage"
  | "location.view"
  | "location.edit"
  | "roles.assign"
  | "settings.manage"
  | "employee.view"
  | "employee.manage"
  | "account.manage"
  | "plan.view"
  | "plan.edit";

export const ROLE_PERMISSIONS: Record<Role, readonly Action[]> = {
  company_admin: [
    "org.view",
    "org.manage",
    "location.manage",
    "location.view",
    "location.edit",
    "roles.assign",
    "settings.manage",
    "employee.view",
    "employee.manage",
    "account.manage",
    "plan.view",
    "plan.edit",
  ],
  sales_manager: [
    "org.view",
    "org.manage",
    "location.manage",
    "location.view",
    "location.edit",
    "roles.assign",
    "employee.view",
    "employee.manage",
    "account.manage",
    "plan.view",
    "plan.edit",
  ],
  regional_manager: [
    "org.view",
    "location.view",
    "location.edit",
    "roles.assign",
    "employee.view",
    "employee.manage",
    "account.manage",
    "plan.view",
    "plan.edit",
  ],
  shop_manager: ["org.view", "location.view", "employee.view", "plan.view", "plan.edit"],
  shop_employee: [],
};

export type NodeKind = "root" | "unit" | "location";

/** Welche Knotenart zu welcher Rolle passt (E64) */
export function roleFitsNode(role: Role, kind: NodeKind) {
  switch (role) {
    case "company_admin":
      return kind === "root";
    case "sales_manager":
      return kind === "root" || kind === "unit";
    case "regional_manager":
      return kind === "unit";
    case "shop_manager":
    case "shop_employee":
      return kind === "location";
  }
}

/** Ein Knoten mit seinem Pfad (ltree als Text, z. B. "a.b.c") */
export type Assignment = {
  id: string;
  role: Role;
  kind: NodeKind;
  nodeId: string;
  nodeName: string;
  path: string;
};

/** Liegt der Pfad im Ast unter (oder gleich) dem Knoten? */
export function isWithin(path: string, nodePath: string) {
  return path === nodePath || path.startsWith(`${nodePath}.`);
}

export function can(assignments: readonly Assignment[], action: Action, path: string) {
  return assignments.some((a) => ROLE_PERMISSIONS[a.role].includes(action) && isWithin(path, a.path));
}

/** Hat die Person diese Aktion irgendwo? (z. B. für die Navigation) */
export function canAnywhere(assignments: readonly Assignment[], action: Action) {
  return assignments.some((a) => ROLE_PERMISSIONS[a.role].includes(action));
}

/** Höchster Rang der Rollen, die den Knoten abdecken */
export function rankAt(assignments: readonly Assignment[], path: string) {
  return Math.max(0, ...assignments.filter((a) => isWithin(path, a.path)).map((a) => ROLE_RANK[a.role]));
}

/** Shop-Mitarbeiter ergibt sich aus der Verankerung und wird nie von Hand vergeben (E66). */
export const AUTO_ROLES: readonly Role[] = ["shop_employee"];

/** Darf ich eine Rolle dieses Rangs vergeben oder entziehen? (nur unterhalb der eigenen; Company Admin alle) */
export function outranks(assignments: readonly Assignment[], path: string, role: Role) {
  const rank = rankAt(assignments, path);
  return rank === ROLE_RANK.company_admin || ROLE_RANK[role] < rank;
}

/** Rollen, die ich an diesem Knoten vergeben darf */
export function assignableRoles(assignments: readonly Assignment[], path: string, kind: NodeKind): Role[] {
  if (!can(assignments, "roles.assign", path)) return [];
  return ROLES.filter((r) => !AUTO_ROLES.includes(r) && outranks(assignments, path, r) && roleFitsNode(r, kind));
}

export function highestRole(assignments: readonly Assignment[]): Role | null {
  return assignments.reduce<Role | null>((best, a) => (!best || ROLE_RANK[a.role] > ROLE_RANK[best] ? a.role : best), null);
}

/** Pfad-Bezeichner wie in der Datenbank (app.node_label) */
export function nodeLabel(id: string) {
  return id.replaceAll("-", "_");
}

/**
 * Sichtbarkeit der Module (Block 5): „lead“ = Shopleiter und höher, „always“ = alle.
 * Der Support-Zugriff sieht alles (nur lesen, E55).
 */
export type ModulePermission =
  | "always"
  | "lead"
  | "org.view"
  | "employee.view"
  | "location.view"
  | "plan.view"
  | "settings.manage"
  | "platform.admin";

export function canSeeModule(permission: ModulePermission, assignments: readonly Assignment[], support = false) {
  if (permission === "platform.admin") return false;
  if (permission === "always" || support) return true;
  if (permission === "lead") return assignments.some((a) => a.role !== "shop_employee");
  return canAnywhere(assignments, permission);
}
