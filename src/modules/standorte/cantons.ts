/** Die 26 Kantone (Kürzel wie in der Datenbank, app.is_canton); Namen in messages/de.json */
export const CANTONS = [
  "AG", "AI", "AR", "BE", "BL", "BS", "FR", "GE", "GL", "GR", "JU", "LU", "NE",
  "NW", "OW", "SG", "SH", "SO", "SZ", "TG", "TI", "UR", "VD", "VS", "ZG", "ZH",
] as const;
export type Canton = (typeof CANTONS)[number];

export function isCanton(value: unknown): value is Canton {
  return typeof value === "string" && (CANTONS as readonly string[]).includes(value);
}
