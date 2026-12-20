/** Datum und Uhrzeit in Zürcher Zeit, Schweizer Schreibweise (z. B. 19.12.2026, 14:30). */
export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "–";
  return new Intl.DateTimeFormat("de-CH", {
    timeZone: "Europe/Zurich",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "–";
  return new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric" }).format(
    new Date(value),
  );
}
