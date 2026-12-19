import type { Assignment } from "@/lib/auth/roles";

export type ScopeOption = { nodeId: string; kind: Assignment["kind"]; name: string; path: string };

/** Bereiche zur Auswahl: jeder Knoten mit eigener Zuständigkeit, einmal (höchste Rolle zuerst). */
export function scopeOptions(assignments: readonly Assignment[]): ScopeOption[] {
  const seen = new Set<string>();
  const out: ScopeOption[] = [];
  for (const a of assignments) {
    if (seen.has(a.nodeId)) continue;
    seen.add(a.nodeId);
    out.push({ nodeId: a.nodeId, kind: a.kind, name: a.nodeName, path: a.path });
  }
  return out;
}

/** Gewählter Bereich: der gespeicherte, falls noch gültig, sonst der erste. */
export function selectedScope(options: readonly ScopeOption[], savedNodeId: string | null) {
  return options.find((o) => o.nodeId === savedNodeId) ?? options[0] ?? null;
}
