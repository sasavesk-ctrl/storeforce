import { describe, expect, it } from "vitest";
import { accountStatus, currentTerm, dayBefore, filterPeople, parseAnchor, termHistory, weeklyTarget, type Term } from "./people";

const terms: Term[] = [
  { id: "a", validFrom: "2020-01-01", kind: "salaried", pensum: 100, minHours: null, maxHours: null },
  { id: "b", validFrom: "2026-03-01", kind: "salaried", pensum: 80, minHours: null, maxHours: null },
  { id: "c", validFrom: "2027-01-01", kind: "hourly", pensum: null, minHours: null, maxHours: 60 },
];

describe("Sollzeit", () => {
  it("rechnet Pensum × Sollarbeitszeit", () => {
    expect(weeklyTarget(80, 42)).toBe(33.6);
    expect(weeklyTarget(100, 42)).toBe(42);
    expect(weeklyTarget(33.3, 41)).toBe(13.7);
  });
});

describe("Anstellungs-Historie", () => {
  it("berechnet „gültig bis“ und sperrt ältere Einträge", () => {
    const h = termHistory(terms, "2026-12-20");
    expect(h.map((t) => t.id)).toEqual(["c", "b", "a"]);
    expect(h[0]).toMatchObject({ validUntil: null, locked: false, current: false });
    expect(h[1]).toMatchObject({ validUntil: "2026-12-31", locked: true, current: true });
    expect(h[2]).toMatchObject({ validUntil: "2026-02-28", locked: true, first: true });
  });
  it("findet die heute gültige Anstellung, vor dem Eintritt die erste", () => {
    expect(currentTerm(terms, "2026-12-20")?.id).toBe("b");
    expect(currentTerm(terms, "2019-05-01")?.id).toBe("a");
    expect(currentTerm([], "2026-01-01")).toBeNull();
  });
  it("Tag davor über Monats- und Jahresgrenzen", () => {
    expect(dayBefore("2026-03-01")).toBe("2026-02-28");
    expect(dayBefore("2024-03-01")).toBe("2024-02-29");
    expect(dayBefore("2027-01-01")).toBe("2026-12-31");
  });
});

describe("Kontostatus", () => {
  const now = new Date("2026-12-20T10:00:00Z");
  it("zeigt abgelaufene temporäre Passwörter", () => {
    expect(accountStatus("temp", "2026-12-19T10:00:00Z", now)).toBe("expired");
    expect(accountStatus("temp", "2026-12-25T10:00:00Z", now)).toBe("temp");
    expect(accountStatus("locked", null, now)).toBe("locked");
    expect(accountStatus("seltsam", null, now)).toBe("unknown");
  });
});

describe("Personenliste filtern", () => {
  const rows = [
    { employeeId: "1", profileId: null, name: "Laura Meier", sortName: "Meier Laura", personnelNumber: "P1001", anchorPath: "r.ost.zh", active: true },
    { employeeId: "2", profileId: "x", name: "Jonas Keller", sortName: "Keller Jonas", personnelNumber: "P1002", anchorPath: "r.west", active: true },
    { employeeId: "3", profileId: null, name: "Otto Weg", sortName: "Weg Otto", personnelNumber: null, anchorPath: "r.ost", active: false },
    { employeeId: null, profileId: "y", name: "Andrea Admin", sortName: "Andrea Admin", personnelNumber: null, anchorPath: null, active: true },
  ];
  it("zeigt standardmässig aktive, sortiert nach Nachname", () => {
    expect(filterPeople(rows, {}).map((r) => r.name)).toEqual(["Andrea Admin", "Jonas Keller", "Laura Meier"]);
  });
  it("filtert nach Bereich (Ast) und Art", () => {
    expect(filterPeople(rows, { scopePath: "r.ost" }).map((r) => r.name)).toEqual(["Laura Meier"]);
    expect(filterPeople(rows, { art: "konto" }).map((r) => r.name)).toEqual(["Andrea Admin"]);
    expect(filterPeople(rows, { status: "inaktiv" }).map((r) => r.name)).toEqual(["Otto Weg"]);
  });
  it("sucht nach Name und Personalnummer", () => {
    expect(filterPeople(rows, { q: "p1002" }).map((r) => r.name)).toEqual(["Jonas Keller"]);
    expect(filterPeople(rows, { q: "lau" }).map((r) => r.name)).toEqual(["Laura Meier"]);
  });
});

describe("Verankerung im Formular", () => {
  it("liest Standort oder Pool", () => {
    expect(parseAnchor("location:abc")).toEqual({ location: "abc", unit: null });
    expect(parseAnchor("unit:def")).toEqual({ location: null, unit: "def" });
    expect(parseAnchor("")).toBeNull();
  });
});
