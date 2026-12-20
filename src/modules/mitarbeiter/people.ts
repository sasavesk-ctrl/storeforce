/*
 * Reine Hilfsfunktionen für Mitarbeiter und Konten (Etappe 3), ohne Server- oder Browserbezug.
 */

export type AccountStatus = "none" | "unknown" | "invited" | "temp" | "expired" | "active" | "locked";
export type EmploymentKind = "salaried" | "hourly";

export type Term = {
  id: string;
  validFrom: string; // ISO-Datum JJJJ-MM-TT
  kind: EmploymentKind;
  pensum: number | null;
  minHours: number | null;
  maxHours: number | null;
};

/** Sollzeit pro Woche aus Pensum und Sollarbeitszeit des Unternehmens, auf 0,1 h gerundet (Block 6). */
export function weeklyTarget(pensum: number, weeklyHours: number) {
  return Math.round(((pensum * weeklyHours) / 100) * 10) / 10;
}

/** Tag vor einem ISO-Datum (für „gültig bis“) */
export function dayBefore(isoDate: string) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export type TermRow = Term & { validUntil: string | null; locked: boolean; first: boolean; current: boolean };

/**
 * Historie der Anstellung, neueste zuerst: mit „gültig bis“, aktuellem Eintrag und Sperre
 * (nur der jüngste ist änderbar, E68).
 */
export function termHistory(terms: readonly Term[], today: string): TermRow[] {
  const asc = [...terms].sort((a, b) => a.validFrom.localeCompare(b.validFrom));
  const currentIdx = asc.reduce((idx, t, i) => (t.validFrom <= today ? i : idx), asc.length ? 0 : -1);
  return asc
    .map((t, i) => ({
      ...t,
      validUntil: i < asc.length - 1 ? dayBefore(asc[i + 1].validFrom) : null,
      locked: i < asc.length - 1,
      first: i === 0,
      current: i === currentIdx,
    }))
    .reverse();
}

/** Heute gültige Anstellung (vor dem Eintritt: die erste) */
export function currentTerm(terms: readonly Term[], today: string): Term | null {
  return termHistory(terms, today).find((t) => t.current) ?? null;
}

/** Abgelaufenes temporäres Passwort als eigener Status anzeigen */
export function accountStatus(
  base: string | null | undefined,
  tempExpiresAt: string | null | undefined,
  now: Date = new Date(),
): AccountStatus {
  if (base === "temp" && tempExpiresAt && new Date(tempExpiresAt).getTime() <= now.getTime()) return "expired";
  const known: AccountStatus[] = ["none", "unknown", "invited", "temp", "active", "locked"];
  return known.includes(base as AccountStatus) ? (base as AccountStatus) : "unknown";
}

export type PersonRow = {
  employeeId: string | null;
  profileId: string | null;
  name: string;
  sortName: string;
  personnelNumber: string | null;
  anchorPath: string | null;
  active: boolean;
};

export type PeopleFilter = { q?: string; art?: string; status?: string; scopePath?: string | null };

/** Liegt der Pfad im Ast unter (oder gleich) dem Knoten? */
function within(path: string, nodePath: string) {
  return path === nodePath || path.startsWith(`${nodePath}.`);
}

/**
 * Filter der Personenliste. Der Bereich gilt nur für Mitarbeiter; Konten ohne Mitarbeiter
 * erscheinen nur ohne Bereichseinschränkung (ganzes Unternehmen) oder mit Filter „nur Konto“.
 */
export function filterPeople<T extends PersonRow>(rows: readonly T[], f: PeopleFilter): T[] {
  const q = f.q?.trim().toLowerCase();
  return rows
    .filter((r) => {
      if (f.art === "mitarbeiter" && !r.employeeId) return false;
      if (f.art === "konto" && r.employeeId) return false;
      if ((f.status ?? "aktiv") === "aktiv" ? !r.active : r.active) return false;
      if (f.scopePath && r.employeeId && (!r.anchorPath || !within(r.anchorPath, f.scopePath))) return false;
      if (f.scopePath && !r.employeeId && f.art !== "konto") return false;
      if (q && !r.name.toLowerCase().includes(q) && !(r.personnelNumber ?? "").toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => a.sortName.localeCompare(b.sortName, "de-CH"));
}

/** Verankerung im Formular: "location:<id>" oder "unit:<id>" */
export function parseAnchor(value: string | null | undefined): { location: string | null; unit: string | null } | null {
  const m = /^(location|unit):(.+)$/.exec(value ?? "");
  if (!m) return null;
  return m[1] === "location" ? { location: m[2], unit: null } : { location: null, unit: m[2] };
}
