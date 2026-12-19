# Datenbank (Supabase)

- **Lokal:** `npx supabase start` (läuft in OrbStack/Docker), `npx supabase stop` zum Beenden.
  - Studio (Datenbank ansehen): http://127.0.0.1:54323
  - Testpostfach für E-Mails (Mailpit): http://127.0.0.1:54324
- **migrations/**: versionierte Schemaänderungen (E45), nie von Hand in Staging/Produktion.
- **seed.sql**: lokale Testdaten, läuft bei `npx supabase db reset`.
- **tests/**: RLS-Tests (pgTAP), `npx supabase test db`.

## Lokale Testkonten

Diese Konten gibt es nur in der lokalen Datenbank. Sie werden mit `seed.sql` erzeugt.

| Rolle | E-Mail | Passwort |
|---|---|---|
| Platform Admin | plattform@storeforce.test | Plattform-Demo-2026 |
| Company Admin (Muster Retail AG) | admin@muster-retail.test | Admin-Demo-2026 |
| Verkaufsleiter (ganzes Unternehmen) | verkaufsleiter@muster-retail.test | Verkauf-Demo-2026 |
| Regionaler Verkaufsleiter (Region Ost) | region-ost@muster-retail.test | Region-Demo-2026 |
| Shopleiter (Zürich Bahnhofstrasse + Oerlikon) | shopleiter@muster-retail.test | Shop-Demo-2026 |
| Shop-Mitarbeiterin (Zürich Bahnhofstrasse) | mitarbeiter@muster-retail.test | Team-Demo-2026 |
| Konto ohne Rolle (zum Vergeben) | neu@muster-retail.test | Neu-Demo-2026 |

Die Domain `.test` ist reserviert und kann keine echten E-Mails empfangen. Mails erscheinen im
Testpostfach.
