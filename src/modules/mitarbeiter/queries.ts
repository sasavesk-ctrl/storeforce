import "server-only";
import { can, nodeLabel, type Assignment, type NodeKind } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

export type OrgNodeInfo = {
  id: string;
  kind: NodeKind;
  name: string;
  /** Anzeige mit Kürzel bzw. Pfad, z. B. „ZH-BHF · Zürich Bahnhofstrasse“ */
  label: string;
  path: string;
  active: boolean;
};

/** Sichtbare Einheiten und Standorte mit Pfad (für Verankerung, Rollen und Bereich) */
export async function loadNodes(db: Db, companyId: string) {
  const [{ data: units }, { data: locations }] = await Promise.all([
    db.from("org_units").select("id, parent_id, name, path, active").eq("company_id", companyId),
    db.from("locations").select("id, org_unit_id, name, short_code, active").eq("company_id", companyId),
  ]);
  const nodes = new Map<string, OrgNodeInfo>();
  const unitById = new Map((units ?? []).map((u) => [u.id, u]));
  for (const u of units ?? []) {
    // Name mit übergeordneter Einheit, z. B. „Region Ost › Team Zürich“ (ohne Wurzel)
    const parent = u.parent_id ? unitById.get(u.parent_id) : undefined;
    const label = parent?.parent_id ? `${parent.name} › ${u.name}` : u.name;
    nodes.set(u.id, { id: u.id, kind: u.parent_id ? "unit" : "root", name: u.name, label, path: String(u.path), active: u.active });
  }
  for (const l of locations ?? []) {
    const unit = unitById.get(l.org_unit_id);
    if (!unit) continue;
    nodes.set(l.id, {
      id: l.id,
      kind: "location",
      name: l.name,
      label: `${l.short_code} · ${l.name}`,
      path: `${String(unit.path)}.${nodeLabel(l.id)}`,
      active: l.active,
    });
  }
  return nodes;
}

/** Knoten, an denen ich eine Aktion ausführen darf (aktiv, sortiert: Standorte, dann Einheiten) */
export function nodesWhere(nodes: Map<string, OrgNodeInfo>, assignments: readonly Assignment[], action: Parameters<typeof can>[1]) {
  return [...nodes.values()]
    .filter((n) => n.active && can(assignments, action, n.path))
    .sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label, "de-CH") : a.kind === "location" ? -1 : 1));
}

export type AnchorOption = { value: string; label: string; group: "location" | "pool" };

/** Auswahl für die Verankerung: Standorte und Pools an Einheiten (E7) */
export function anchorOptions(nodes: OrgNodeInfo[]): AnchorOption[] {
  return nodes.map((n) => ({
    value: `${n.kind === "location" ? "location" : "unit"}:${n.id}`,
    label: n.label,
    group: n.kind === "location" ? "location" : "pool",
  }));
}

/** Heute in Zürich als ISO-Datum */
export function todayZurich(now: Date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(now);
}
