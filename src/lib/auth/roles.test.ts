import { describe, expect, it } from "vitest";
import { assignableRoles, can, canAnywhere, isWithin, rankAt, roleFitsNode, type Assignment } from "./roles";

const root = "r";
const ost = "r.ost";
const zh = "r.ost.zh";
const bhf = "r.ost.zh.bhf";
const bern = "r.mitte.bern";

const a = (role: Assignment["role"], path: string, kind: Assignment["kind"] = "unit"): Assignment => ({
  id: path + role,
  role,
  kind,
  nodeId: path,
  nodeName: path,
  path,
});

describe("Pfade", () => {
  it("erkennt den Ast", () => {
    expect(isWithin(bhf, ost)).toBe(true);
    expect(isWithin(ost, ost)).toBe(true);
    expect(isWithin("r.ostschweiz", ost)).toBe(false); // gleicher Anfang, anderer Knoten
    expect(isWithin(ost, bhf)).toBe(false);
  });
});

describe("Rechte", () => {
  const rvl = [a("regional_manager", ost)];
  it("Regionalleiter liest den Ast, ändert die Struktur nicht", () => {
    expect(can(rvl, "org.view", bhf)).toBe(true);
    expect(can(rvl, "org.manage", zh)).toBe(false);
    expect(can(rvl, "org.view", bern)).toBe(false);
  });

  it("Rechte addieren sich bei mehreren Zuweisungen", () => {
    const multi = [a("shop_manager", bhf, "location"), a("sales_manager", "r.mitte")];
    expect(can(multi, "org.manage", bern)).toBe(true);
    expect(can(multi, "org.manage", bhf)).toBe(false);
    expect(canAnywhere(multi, "location.manage")).toBe(true);
  });

  it("Rang am Knoten ist der höchste abdeckende", () => {
    const both = [a("sales_manager", root, "root"), a("regional_manager", ost)];
    expect(rankAt(both, bhf)).toBe(40);
    expect(rankAt([a("regional_manager", ost)], bern)).toBe(0);
  });
});

describe("Rollen vergeben", () => {
  it("nur unterhalb der eigenen Rolle und passend zur Knotenart", () => {
    const rvl = [a("regional_manager", ost)];
    // Shop-Mitarbeiter kommt nur automatisch aus der Verankerung (E66)
    expect(assignableRoles(rvl, bhf, "location")).toEqual(["shop_manager"]);
    expect(assignableRoles(rvl, zh, "unit")).toEqual([]);
    expect(assignableRoles(rvl, bern, "location")).toEqual([]);
  });

  it("Verkaufsleiter vergibt Regionalleiter, aber keinen Verkaufsleiter", () => {
    const vl = [a("sales_manager", root, "root")];
    expect(assignableRoles(vl, ost, "unit")).toEqual(["regional_manager"]);
    expect(assignableRoles(vl, root, "root")).toEqual([]);
  });

  it("Company Admin vergibt alle Rollen", () => {
    const ca = [a("company_admin", root, "root")];
    expect(assignableRoles(ca, root, "root")).toEqual(["company_admin", "sales_manager"]);
    expect(assignableRoles(ca, ost, "unit")).toEqual(["sales_manager", "regional_manager"]);
  });

  it("Knotenart je Rolle (E64)", () => {
    expect(roleFitsNode("company_admin", "unit")).toBe(false);
    expect(roleFitsNode("regional_manager", "root")).toBe(false);
    expect(roleFitsNode("shop_manager", "unit")).toBe(false);
    expect(roleFitsNode("shop_employee", "location")).toBe(true);
  });
});
