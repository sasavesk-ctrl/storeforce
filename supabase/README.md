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
| Pool-Mitarbeiter Region Ost, ohne Rolle (zum Vergeben) | neu@muster-retail.test | Neu-Demo-2026 |
| Ausgetreten am 30.11.2026 (Login gesperrt) | ausgetreten@muster-retail.test | Weg-Demo-2026 |

Ausserdem gibt es `reset@muster-retail.test` (Pool-Mitarbeiterin Region Mitte, ohne Rolle) für den
Test „Passwort vergessen“; ihr Passwort wird von den Tests geändert.

Dazu kommen 80 Mitarbeiter ohne Konto (5 pro Filiale, einige im Pool), teils im Stundenlohn und
teils mit einer Pensumänderung per 01.03.2026.

Standorte (Etappe 4): alle 15 Filialen mit Kanton, Adresse und Öffnungszeiten ab 01.01.2026
(Standard Mo–Fr 09–19, Sa 09–17; Bahnhof-Filialen Zürich und Bern auch sonntags; Frauenfeld mit
Mittagspause). Luzern hat Winterzeiten ab 01.11.2026. Ausnahmen: Inventur in Zürich Oerlikon
(04.01.2027), Sonntagsverkauf in Bern Westside (20.12.2026). Zürich Bahnhofstrasse ist am
Stephanstag 2026 von 10 bis 17 Uhr geöffnet.

Planung (Etappe 5): Unternehmensvorlagen Früh, Mittel, Spät und Ganztag, dazu die Filialvorlage
„Sonntag“ in Zürich Bahnhofstrasse. Schichten für Zürich Bahnhofstrasse und Zürich Oerlikon in
KW 51 und KW 52/2026, alles als Entwurf. Absichtlich enthalten sind offene Schichten, eine zu
kurze Ruhezeit (Elias Fischer, 22./23.12.), eine Schicht an Weihnachten (Sandra Shop) und eine
Person deutlich über dem Soll (Samuel Wyss, 40 %).

Die Domain `.test` ist reserviert und kann keine echten E-Mails empfangen. Mails erscheinen im
Testpostfach.

### Einladungsmail kommt auf Englisch

Nach `supabase db reset` findet der lokale Auth-Dienst die eigene Mailvorlage manchmal nicht mehr
(Meldung `templatemailer … 404` im Log). Dann den lokalen Gateway neu starten:

```bash
docker restart supabase_kong_storeforce
```

## Testmandate aufräumen

Der Browser-Test `e2e/plattform.spec.ts` legt bei jedem Lauf ein Mandat „Test Mode AG …“
an (Company Admin mit E-Mail `@testmode.test`). Nach allen Playwright-Tests entfernt
`e2e/global-teardown.ts` diese Mandate automatisch. Von Hand geht es so:

```bash
docker exec -i supabase_db_storeforce psql -U postgres -v ON_ERROR_STOP=1 < supabase/scripts/remove-test-companies.sql
```

Das Skript ist nur für die lokale Entwicklung gedacht. In der App werden Mandate nie gelöscht,
nur gesperrt.
