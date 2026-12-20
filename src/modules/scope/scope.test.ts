import { describe, expect, it } from "vitest";
import type { Assignment } from "@/lib/auth/roles";
import { scopeOptions, selectedScope } from "./scope";

const a = (nodeId: string, role: Assignment["role"]): Assignment => ({
  id: nodeId + role,
  role,
  kind: "location",
  nodeId,
  nodeName: nodeId,
  path: nodeId,
});

describe("Bereichswähler", () => {
  it("zeigt jeden Knoten nur einmal", () => {
    expect(scopeOptions([a("bhf", "shop_manager"), a("bhf", "shop_employee"), a("oer", "shop_manager")]).map((o) => o.nodeId)).toEqual([
      "bhf",
      "oer",
    ]);
  });

  it("nimmt den gespeicherten Bereich, sonst den ersten", () => {
    const opts = scopeOptions([a("bhf", "shop_manager"), a("oer", "shop_manager")]);
    expect(selectedScope(opts, "oer")?.nodeId).toBe("oer");
    expect(selectedScope(opts, "weg")?.nodeId).toBe("bhf");
    expect(selectedScope([], null)).toBeNull();
  });
});
