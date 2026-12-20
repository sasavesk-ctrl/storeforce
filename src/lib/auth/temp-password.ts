import { randomInt } from "node:crypto";

/** Gültigkeit eines temporären Passworts (E18) */
export const TEMP_PASSWORD_DAYS = 7;

// Ohne leicht verwechselbare Zeichen (0/O, 1/l/I), damit man es gut vorlesen und abtippen kann.
const LOWER = "abcdefghjkmnpqrstuvwxyz";
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const ALL = LOWER + UPPER + DIGITS;

/**
 * Zufälliges temporäres Passwort, 14 Zeichen in Gruppen (z. B. "Kp7m-x3Rt-Qa9w-Hn"), mit
 * mindestens einem Klein-, Grossbuchstaben und einer Ziffer. Kryptografisch sicherer Zufall.
 */
export function generateTempPassword(): string {
  const pick = (set: string) => set[randomInt(set.length)];
  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS)];
  while (chars.length < 14) chars.push(pick(ALL));
  // Fisher-Yates mischen
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  const s = chars.join("");
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}-${s.slice(12)}`;
}

/** Ist ein temporäres Passwort abgelaufen? */
export function isTempPasswordExpired(expiresAt: string | null | undefined, now: Date = new Date()) {
  return !!expiresAt && new Date(expiresAt).getTime() <= now.getTime();
}

/** Zulässige Dauer einer Support-Freigabe in Stunden (E56) */
export const SUPPORT_GRANT_HOURS = [1, 24, 168] as const;
export type SupportGrantHours = (typeof SUPPORT_GRANT_HOURS)[number];
export function isSupportGrantHours(value: number): value is SupportGrantHours {
  return (SUPPORT_GRANT_HOURS as readonly number[]).includes(value);
}

/**
 * Sperrt der Mitarbeiter den Login? Deaktiviert oder Austrittsdatum vorbei (E69).
 * Gleiche Regel wie app.employee_blocks_login in der Datenbank (Datum in Zürcher Zeit).
 */
export function employeeBlocksLogin(active: boolean, exitDate: string | null | undefined, now: Date = new Date()) {
  if (!active) return true;
  if (!exitDate) return false;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(now);
  return exitDate < today;
}
