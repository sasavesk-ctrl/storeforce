import { describe, expect, it } from "vitest";
import { employeeBlocksLogin, generateTempPassword, isSupportGrantHours, isTempPasswordExpired } from "./temp-password";

describe("temporäres Passwort", () => {
  it("hat 14 Zeichen in Vierergruppen und erfüllt die Mindestlänge", () => {
    for (let i = 0; i < 200; i++) {
      const pw = generateTempPassword();
      expect(pw).toMatch(/^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{2}$/);
      expect(pw.replaceAll("-", "")).toMatch(/[a-z]/);
      expect(pw.replaceAll("-", "")).toMatch(/[A-Z]/);
      expect(pw.replaceAll("-", "")).toMatch(/[2-9]/);
      expect(pw.length).toBeGreaterThanOrEqual(10);
    }
  });

  it("enthält keine verwechselbaren Zeichen", () => {
    for (let i = 0; i < 200; i++) expect(generateTempPassword()).not.toMatch(/[0O1lI]/);
  });

  it("ist jedes Mal anders", () => {
    const set = new Set(Array.from({ length: 500 }, generateTempPassword));
    expect(set.size).toBe(500);
  });

  it("erkennt den Ablauf", () => {
    const now = new Date("2026-12-19T12:00:00Z");
    expect(isTempPasswordExpired(null, now)).toBe(false);
    expect(isTempPasswordExpired("2026-12-26T12:00:00Z", now)).toBe(false);
    expect(isTempPasswordExpired("2026-12-19T12:00:00Z", now)).toBe(true);
    expect(isTempPasswordExpired("2026-12-18T12:00:00Z", now)).toBe(true);
  });
});

describe("Freigabedauer", () => {
  it("erlaubt nur 1 Stunde, 1 Tag oder 7 Tage", () => {
    expect([1, 24, 168].every(isSupportGrantHours)).toBe(true);
    expect([0, 2, 48, 720].some(isSupportGrantHours)).toBe(false);
  });
});

describe("Login nach Austritt (E69)", () => {
  const now = new Date("2026-12-20T23:30:00Z"); // in Zürich bereits der 21.12.
  it("sperrt deaktivierte und ausgetretene Mitarbeiter", () => {
    expect(employeeBlocksLogin(false, null, now)).toBe(true);
    expect(employeeBlocksLogin(true, "2026-12-20", now)).toBe(true);
    expect(employeeBlocksLogin(true, "2026-12-21", now)).toBe(false);
    expect(employeeBlocksLogin(true, null, now)).toBe(false);
  });
});
