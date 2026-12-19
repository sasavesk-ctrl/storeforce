export const locales = ["de", "fr", "it"] as const;
export type Locale = (typeof locales)[number];

// v1 nur Deutsch (E8). Weitere Sprachen: messages/<locale>.json anlegen
// und die Sprache später aus dem Profil bzw. den Mandanteneinstellungen lesen.
export const defaultLocale: Locale = "de";
export const activeLocales: Locale[] = ["de"];
