import { describe, expect, it } from "vitest";
import { activeChildren, ancestry, buildTree, moveTargets, subtreeStats, withoutInactive, type LocationRow, type UnitRow } from "./tree";

const u = (id: string, parent: string | null, path: string, active = true): UnitRow => ({
  id,
  parent_id: parent,
  name: id,
  path,
  active,
  level_type_id: null,
});
const l = (id: string, unit: string, active = true): LocationRow => ({ id, org_unit_id: unit, name: id, short_code: id.toUpperCase(), active });

const units = [u("root", null, "r"), u("ost", "root", "r.ost"), u("zh", "ost", "r.ost.zh"), u("west", "root", "r.west", false)];
const locations = [l("bhf", "zh"), l("oer", "zh"), l("wi", "ost", false)];

describe("Organisationsbaum", () => {
  it("baut den Baum: Einheiten vor Standorten, Pfad der Standorte", () => {
    const { roots, byId } = buildTree(units, locations);
    expect(roots.map((r) => r.id)).toEqual(["root"]);
    expect(byId.get("ost")!.children.map((c) => c.id)).toEqual(["zh", "wi"]);
    expect(byId.get("bhf")!.path).toBe("r.ost.zh.bhf");
    expect(byId.get("root")!.kind).toBe("root");
  });

  it("zeigt Knoten ohne sichtbare Eltern als oberste Ebene (z. B. Shopleiter)", () => {
    const { roots } = buildTree([u("zh", "ost", "r.ost.zh")], [l("bhf", "zh")]);
    expect(roots.map((r) => r.id)).toEqual(["zh"]);
  });

  it("blendet Inaktives aus und liefert den Pfad nach oben", () => {
    const { roots, byId } = buildTree(units, locations);
    const active = withoutInactive(roots);
    expect(active[0].children.map((c) => c.id)).toEqual(["ost"]);
    expect(ancestry(byId, "bhf").map((n) => n.id)).toEqual(["root", "ost", "zh", "bhf"]);
  });

  it("zählt, was beim Verschieben mitwandert", () => {
    const { byId } = buildTree(units, locations);
    expect(subtreeStats(byId.get("ost")!, ["r.ost.zh.bhf", "r.ost", "r.west"])).toEqual({ units: 1, locations: 3, assignments: 2 });
  });

  it("verhindert Deaktivieren mit aktivem Inhalt", () => {
    const { byId } = buildTree(units, locations);
    expect(activeChildren(byId.get("ost")!).map((c) => c.id)).toEqual(["zh"]);
  });

  it("schliesst den eigenen Ast, die heutige Einheit und Inaktives als Ziel aus", () => {
    const { byId } = buildTree(units, locations);
    expect(moveTargets(byId, byId.get("ost")!, () => true).map((t) => t.node.id)).toEqual([]);
    expect(moveTargets(byId, byId.get("bhf")!, () => true).map((t) => t.label)).toEqual(["root", "root › ost"]);
    expect(moveTargets(byId, byId.get("bhf")!, (t) => t.id !== "root").map((t) => t.node.id)).toEqual(["ost"]);
  });
});
