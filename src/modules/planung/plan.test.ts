import { describe, expect, it } from "vitest";
import {
  coverage,
  formatDuration,
  formatHours,
  fromMinutes,
  hourlyTone,
  hoursTone,
  isoWeek,
  legalBreak,
  parseWeekParam,
  suggestBreak,
  validateShiftTimes,
  weekDays,
  weekParam,
  withinSpans,
  workMinutes,
  worstSeverity,
} from "./plan";

describe("Pausen nach Arbeitsgesetz (E34)", () => {
  it("richtet sich nach der Arbeitszeit ohne Pause", () => {
    expect(legalBreak(330)).toBe(0);
    expect(legalBreak(331)).toBe(15);
    expect(legalBreak(421)).toBe(30);
    expect(legalBreak(541)).toBe(60);
  });

  it("schlägt dieselbe Pause vor wie die Datenbank", () => {
    expect(suggestBreak(330)).toBe(0); // 5,5 h
    expect(suggestBreak(360)).toBe(15); // 6 h
    expect(suggestBreak(440)).toBe(30); // 7 h 20
    expect(suggestBreak(570)).toBe(30); // 9 h 30
    expect(suggestBreak(600)).toBe(60); // 10 h
  });

  it("rechnet die Arbeitszeit ohne Pause", () => {
    expect(workMinutes("08:00", "14:00", 15)).toBe(345);
    expect(workMinutes("16:00", "24:00", 30)).toBe(450);
  });
});

describe("Schichtzeiten (E78)", () => {
  it("erlaubt 24:00 als Ende, aber nicht über Mitternacht", () => {
    expect(validateShiftTimes("16:00", "24:00", 30)).toBeNull();
    expect(validateShiftTimes("24:00", "24:00", 0)).toBe("shift_time");
    expect(validateShiftTimes("22:00", "02:00", 0)).toBe("shift_order");
  });

  it("prüft Raster und Pause", () => {
    expect(validateShiftTimes("08:03", "12:00", 0)).toBe("shift_grid");
    expect(validateShiftTimes("08:00", "12:00", 240)).toBe("break_invalid");
    expect(validateShiftTimes("8:00", "12:00", 0)).toBe("shift_time");
  });

  it("wandelt Minuten zurück", () => {
    expect(fromMinutes(510)).toBe("08:30");
    expect(fromMinutes(1440)).toBe("24:00");
  });
});

describe("Kalenderwochen (ISO 8601)", () => {
  it("kennt KW 53 und den Jahreswechsel", () => {
    expect(isoWeek("2026-12-28")).toEqual({ year: 2026, week: 53 });
    expect(isoWeek("2027-01-03")).toEqual({ year: 2026, week: 53 });
    expect(isoWeek("2027-01-04")).toEqual({ year: 2027, week: 1 });
    expect(isoWeek("2024-12-30")).toEqual({ year: 2025, week: 1 });
  });

  it("liest und schreibt die Adresse", () => {
    expect(weekParam("2026-12-24")).toBe("2026-W52");
    expect(parseWeekParam("2026-W52")).toBe("2026-12-21");
    expect(parseWeekParam("2026-W53")).toBe("2026-12-28");
    expect(parseWeekParam("2027-W53")).toBeNull(); // 2027 hat nur 52 Wochen
    expect(parseWeekParam("2026-52")).toBeNull();
  });

  it("liefert sieben Tage ab Montag", () => {
    expect(weekDays("2026-12-28")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });
});

describe("Stunden vs. Soll", () => {
  it("schreibt Stunden mit Komma", () => {
    expect(formatHours(1890)).toBe("31,5");
    expect(formatHours(2520)).toBe("42");
    expect(formatHours(2016)).toBe("33,6");
    expect(formatDuration(345)).toBe("5 h 45 min");
    expect(formatDuration(360)).toBe("6 h");
  });

  it("markiert deutliche Abweichungen ab der Schwelle", () => {
    expect(hoursTone(2700, 2520, 10)).toBe("ok");
    expect(hoursTone(2800, 2520, 10)).toBe("over");
    expect(hoursTone(2000, 2520, 10)).toBe("under");
    expect(hoursTone(100, 0, 10)).toBe("none");
  });

  it("vergleicht Stundenlöhner mit Min./Max. pro Monat", () => {
    expect(hourlyTone(81 * 60, 20, 80)).toBe("over");
    expect(hourlyTone(10 * 60, 20, 80)).toBe("under");
    expect(hourlyTone(10 * 60, null, null)).toBe("none");
  });
});

describe("Tagesansicht", () => {
  it("zählt Anwesende pro halbe Stunde", () => {
    const slots = coverage(
      [
        { starts: "08:00", ends: "14:00" },
        { starts: "13:00", ends: "19:30" },
      ],
      toM("12:30"),
      toM("15:00"),
    );
    expect(slots.map((s) => s.count)).toEqual([1, 2, 2, 1, 1]);
  });

  it("erkennt Lücken in der Öffnungszeit", () => {
    expect(withinSpans(toM("12:30"), [["09:00", "12:00"], ["13:30", "18:30"]])).toBe(false);
    expect(withinSpans(toM("13:30"), [["09:00", "12:00"], ["13:30", "18:30"]])).toBe(true);
  });

  it("nimmt die schwerste Stufe", () => {
    expect(worstSeverity([])).toBeNull();
    expect(
      worstSeverity([
        { code: "outside_hours", severity: "info", detail: {} },
        { code: "rest_short", severity: "warning", detail: {} },
      ]),
    ).toBe("warning");
  });
});

function toM(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
