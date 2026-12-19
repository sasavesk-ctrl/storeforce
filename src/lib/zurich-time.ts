/**
 * Datum und Uhrzeit immer in Schweizer Zeit (Europe/Zurich), unabhängig davon,
 * wo Server oder Browser laufen. Tage werden als "YYYY-MM-DD" weitergegeben.
 */
const TZ = "Europe/Zurich";

const partsFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const offsetFormat = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "longOffset" });

function parts(date: Date) {
  const p = Object.fromEntries(partsFormat.formatToParts(date).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

function offsetMinutes(date: Date) {
  const name = offsetFormat.formatToParts(date).find((p) => p.type === "timeZoneName")?.value ?? "";
  const m = name.match(/GMT([+-])(\d{2}):(\d{2})/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const LOCAL_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** Heutiger Tag in Zürich, z. B. "2026-12-19". */
export function zurichDay(date: Date = new Date()) {
  return parts(date).day;
}

/** Für <input type="datetime-local">, z. B. "2026-12-19T14:30". */
export function zurichLocal(date: Date = new Date()) {
  const p = parts(date);
  return `${p.day}T${p.time}`;
}

/** "2026-12-19T14:30" (Zürcher Zeit) → Date. Ohne Uhrzeit = Mitternacht. */
export function fromZurichLocal(local: string) {
  const [d, t = "00:00"] = local.split("T");
  const [y, mo, da] = d.split("-").map(Number);
  const [h, mi] = t.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, da, h, mi);
  let ts = guess - offsetMinutes(new Date(guess)) * 60_000;
  const corrected = guess - offsetMinutes(new Date(ts)) * 60_000;
  if (corrected !== ts) ts = corrected;
  return new Date(ts);
}

export function isValidDay(day: string) {
  if (!DAY_PATTERN.test(day)) return false;
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function addDays(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** 1 = Montag … 7 = Sonntag */
export function weekday(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
}

export function mondayOf(day: string) {
  return addDays(day, 1 - weekday(day));
}

export function nextWorkday(day: string) {
  let next = addDays(day, 1);
  while (weekday(next) > 5) next = addDays(next, 1);
  return next;
}

/** Beginn und Ende eines Tages (oder mehrerer Tage) als ISO-Zeitpunkte für Datenbankabfragen. */
export function dayRange(from: string, to: string = from) {
  return { start: fromZurichLocal(from).toISOString(), end: fromZurichLocal(addDays(to, 1)).toISOString() };
}
