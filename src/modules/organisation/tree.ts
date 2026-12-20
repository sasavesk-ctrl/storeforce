import { isWithin, nodeLabel, type NodeKind } from "@/lib/auth/roles";

/*
 * Organisationsbaum aus den flachen Listen der Datenbank (nur sichtbare Knoten).
 * Pfade kommen als Text („a_b.c_d“) wie in app.node_label.
 */

export type UnitRow = { id: string; parent_id: string | null; name: string; path: string; active: boolean; level_type_id: string | null };
export type LocationRow = { id: string; org_unit_id: string; name: string; short_code: string; active: boolean };

export type OrgNode = {
  id: string;
  kind: NodeKind;
  name: string;
  parentId: string | null;
  path: string;
  active: boolean;
  levelTypeId: string | null;
  shortCode: string | null;
  children: OrgNode[];
};

const collator = new Intl.Collator("de-CH");

/** Einheiten zuerst, dann Standorte, je alphabetisch */
function sortChildren(a: OrgNode, b: OrgNode) {
  if (a.kind !== b.kind) return a.kind === "location" ? 1 : -1;
  return collator.compare(a.name, b.name);
}

export function buildTree(units: readonly UnitRow[], locations: readonly LocationRow[]) {
  const byId = new Map<string, OrgNode>();
  for (const u of units) {
    byId.set(u.id, {
      id: u.id,
      kind: u.parent_id ? "unit" : "root",
      name: u.name,
      parentId: u.parent_id,
      path: u.path,
      active: u.active,
      levelTypeId: u.level_type_id,
      shortCode: null,
      children: [],
    });
  }
  for (const l of locations) {
    const parent = byId.get(l.org_unit_id);
    byId.set(l.id, {
      id: l.id,
      kind: "location",
      name: l.name,
      parentId: l.org_unit_id,
      // Pfad wie app.location_path; ist die Einheit unsichtbar, genügt der eigene Bezeichner
      path: parent ? `${parent.path}.${nodeLabel(l.id)}` : nodeLabel(l.id),
      active: l.active,
      levelTypeId: null,
      shortCode: l.short_code,
      children: [],
    });
  }
  const roots: OrgNode[] = [];
  for (const node of byId.values()) {
    const parent = node.parentId ? byId.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  for (const node of byId.values()) node.children.sort(sortChildren);
  roots.sort(sortChildren);
  return { roots, byId };
}

/** Inaktive Knoten (samt allem darunter) ausblenden */
export function withoutInactive(nodes: readonly OrgNode[]): OrgNode[] {
  return nodes.filter((n) => n.active).map((n) => ({ ...n, children: withoutInactive(n.children) }));
}

/** Kette von der obersten sichtbaren Ebene bis zum Knoten (inklusive) */
export function ancestry(byId: ReadonlyMap<string, OrgNode>, id: string): OrgNode[] {
  const chain: OrgNode[] = [];
  let node = byId.get(id);
  while (node) {
    chain.unshift(node);
    node = node.parentId ? byId.get(node.parentId) : undefined;
  }
  return chain;
}

function walk(node: OrgNode, visit: (n: OrgNode) => void) {
  for (const c of node.children) {
    visit(c);
    walk(c, visit);
  }
}

/** Was beim Verschieben mitwandert (Vorschau, E62) */
export function subtreeStats(node: OrgNode, assignmentPaths: readonly string[]) {
  let units = 0;
  let locations = 0;
  walk(node, (n) => {
    if (n.kind === "location") locations++;
    else units++;
  });
  const assignments = assignmentPaths.filter((p) => isWithin(p, node.path)).length;
  return { units, locations, assignments };
}

/** Aktive Einträge direkt darunter, die ein Deaktivieren verhindern (E63) */
export function activeChildren(node: OrgNode) {
  return node.children.filter((c) => c.active);
}

/**
 * Mögliche Ziele zum Verschieben: aktive Einheiten (auch die Wurzel), nicht der eigene Ast
 * und nicht die heutige übergeordnete Einheit. `allowed` prüft das Recht am Ziel.
 */
export function moveTargets(byId: ReadonlyMap<string, OrgNode>, node: OrgNode, allowed: (target: OrgNode) => boolean) {
  return [...byId.values()]
    .filter(
      (t) =>
        t.kind !== "location" &&
        t.active &&
        t.id !== node.parentId &&
        !(node.kind !== "location" && isWithin(t.path, node.path)) &&
        allowed(t),
    )
    .map((t) => ({ node: t, label: ancestry(byId, t.id).map((n) => n.name).join(" › ") }))
    .sort((a, b) => collator.compare(a.label, b.label));
}
