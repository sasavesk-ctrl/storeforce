import { describe, expect, it } from "vitest";
import { addDays, easter, isoWeekday, parseWeek, setHistory, summarizeWeek, validateSpans, weekFromRows, type Weekday } from "./hours";

const names: Record<Weekday, string> = { 1: "Mo", 2: "Di", 3: "Mi", 4: "Do", 5: "Fr", 6: "Sa", 7: "So" };

describe("validateSpans", () => {
  it("akzeptiert mehrere Spannen, unsortiert", () => {
    expect(validateSpans([["13:30", "18:30"], ["09:00", "12:00"]])).toBeNull();
    expect(validateSpans([])).toBeNull();
  });
  it("lehnt Überschneidung, falsche Reihenfolge, Raster und Format ab", () => {
    expect(validateSpans([["09:00", "13:00"], ["12:00", "18:00"]])).toBe("span_overlap");
    expect(validateSpans([["18:00", "09:00"]])).toBe("span_order");
    expect(validateSpans([["09:03", "18:00"]])).toBe("span_grid");
    expect(validateSpans([["9:00", "18:00"]])).toBe("spans_invalid");
    expect(validateSpans([["07:00", "08:00"], ["09:00", "10:00"], ["11:00", "12:00"], ["13:00", "14:00"]])).toBe("spans_too_many");
  });
  it("erlaubt aneinanderstossende Spannen", () => {
    expect(validateSpans([["09:00", "12:00"], ["12:00", "18:00"]])).toBeNull();
  });
});

describe("Woche", () => {
  it("liest JSON und Datenbankzeilen", () => {
    expect(parseWeek({ 1: [["09:00", "19:00"]] })?.[1]).toEqual([["09:00", "19:00"]]);
    expect(parseWeek({ 8: [] })).toBeNull();
    expect(parseWeek([])).toBeNull();
    const week = weekFromRows([
      { weekday: 1, starts: "13:30:00", ends: "18:30:00" },
      { weekday: 1, starts: "09:00:00", ends: "12:00:00" },
    ]);
    expect(week[1]).toEqual([["09:00", "12:00"], ["13:30", "18:30"]]);
    expect(week[2]).toEqual([]);
  });
  it("fasst gleiche Tage zusammen", () => {
    const week = weekFromRows(
      [1, 2, 3, 4, 5].map((d) => ({ weekday: d, starts: "09:00", ends: "19:00" })).concat({ weekday: 6, starts: "09:00", ends: "17:00" }),
    );
    expect(summarizeWeek(week, names)).toEqual([
      { days: "Mo–Fr", hours: "09:00–19:00" },
      { days: "Sa", hours: "09:00–17:00" },
      { days: "So", hours: null },
    ]);
  });
});

describe("setHistory", () => {
  it("nur der jüngste Satz ist änderbar, aktuell ist der heute gültige", () => {
    const rows = setHistory(
      [
        { id: "a", validFrom: "2026-01-01" },
        { id: "b", validFrom: "2027-01-01" },
      ],
      "2026-12-20",
    );
    expect(rows.map((r) => [r.id, r.locked, r.current, r.future, r.validUntil])).toEqual([
      ["b", false, false, true, null],
      ["a", true, true, false, "2026-12-31"],
    ]);
  });
});

describe("Kalender", () => {
  it("berechnet Ostern wie die Datenbank", () => {
    expect(easter(2024)).toBe("2024-03-31");
    expect(easter(2026)).toBe("2026-04-05");
    expect(easter(2027)).toBe("2027-03-28");
    expect(easter(2038)).toBe("2038-04-25");
  });
  it("rechnet mit Tagen über Monats- und Jahresgrenzen", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(isoWeekday("2026-12-20")).toBe(7);
    expect(isoWeekday("2026-12-21")).toBe(1);
  });
});
