import { describe, expect, it } from "vitest";
import { addDays, fromZurichLocal, isValidDay, mondayOf, weekday, zurichDay, zurichLocal } from "./zurich-time";

describe("Zürcher Zeit", () => {
  it("rechnet Winterzeit (UTC+1) korrekt um", () => {
    expect(fromZurichLocal("2026-01-15T08:00").toISOString()).toBe("2026-01-15T07:00:00.000Z");
  });

  it("rechnet Sommerzeit (UTC+2) korrekt um", () => {
    expect(fromZurichLocal("2026-07-15T08:00").toISOString()).toBe("2026-07-15T06:00:00.000Z");
  });

  it("behandelt die Umstellung auf Sommerzeit (29.03.2026, 02:00 → 03:00)", () => {
    expect(fromZurichLocal("2026-03-29T01:30").toISOString()).toBe("2026-03-29T00:30:00.000Z");
    expect(fromZurichLocal("2026-03-29T03:30").toISOString()).toBe("2026-03-29T01:30:00.000Z");
  });

  it("zeigt den Kalendertag in Zürich, nicht in UTC", () => {
    // 23:30 UTC am 31.12. ist in Zürich bereits Neujahr
    expect(zurichDay(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    expect(zurichLocal(new Date("2026-07-01T10:15:00Z"))).toBe("2026-07-01T12:15");
  });

  it("rechnet mit Tagen und Wochen (Montag = 1)", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(weekday("2026-12-20")).toBe(7); // Sonntag
    expect(mondayOf("2026-12-20")).toBe("2026-12-14");
  });

  it("prüft Datumsangaben", () => {
    expect(isValidDay("2026-02-29")).toBe(false);
    expect(isValidDay("2028-02-29")).toBe(true);
    expect(isValidDay("19.12.2026")).toBe(false);
  });
});
