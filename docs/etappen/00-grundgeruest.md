# Etappe 0 – Grundgerüst (Detailplan)

Status: **abgenommen (19.12.2026)** (2026-12-19)
Konzeptbezug: Blöcke 5, 7, 8 · Entscheidungen E30–E33, E43–E51

## Ziel

Am Ende von Etappe 0 läuft storeforce lokal. Man kann sich mit Testkonten anmelden und
abmelden, ein Passwort per E-Mail zurücksetzen und sieht den App-Rahmen im storeforce-Design:
Seitenleiste auf dem Desktop, Tab-Leiste auf dem Smartphone und einen getrennten
Plattformbereich. Die Module sind noch leere Platzhalter. Datenbank, Tests und CI stehen, damit
alle weiteren Etappen darauf aufbauen.

## Umfang

**1. Projekt & Werkzeuge**
- Next.js 16.5 (App Router), React 19, TypeScript strict, ESLint. Gleiche Basis wie
  acquisition-studio, deren bewährte Bausteine (Supabase-Clients, Proxy, Audit,
  Zürich-Zeit) übernehme ich angepasst.
- Vor dem Code lese ich die mitgelieferte Next.js-Doku der installierten Version (z. B. heisst die
  Middleware jetzt `proxy.ts`).
- Tailwind CSS 4 + shadcn/ui. Die Design-Tokens aus `docs/design/tokens.json` werden zu
  CSS-Variablen, die Farben sind semantisch und damit dunkelmodus-fähig.
- Schrift Inter über `next/font`. Sie wird beim Build heruntergeladen und von storeforce selbst
  ausgeliefert, im Betrieb gibt es keine Anfragen an Google (nDSG).
- next-intl mit `messages/de.json`, alle Texte von Anfang an dort (E8).
- Supabase CLI als Projekt-Abhängigkeit, lokale Supabase in OrbStack.

**2. Datenbank (erste Migration)**
- Erweiterungen: `ltree` (Organisationsbaum, ab Etappe 2), `btree_gist` (Doppelbuchungssperre,
  ab Etappe 5).
- `companies`: Mandanten, minimal (Name, Status). Die Verwaltung folgt in Etappe 1.
- `profiles`: zu jedem Login Mandant, Platform-Admin-Kennzeichen, Status, Flag für den
  Passwortwechsel (Mechanik ab Etappe 3).
- `audit_log` + allgemeine Trigger-Funktion („wer, wann, was, vorher/nachher“).
- RLS auf allen Tabellen, Standard „kein Zugriff“. Jeder sieht nur sein eigenes Profil, und das
  Audit-Log ist nicht direkt lesbar.

**3. Anmeldung**
- Seiten: Anmelden, Abmelden, Passwort vergessen, Neues Passwort setzen.
- Die Sitzung wird im `proxy.ts` aufgefrischt. Wer nicht angemeldet ist, wird zur Anmeldung
  geleitet. Verbindlich geprüft wird serverseitig und in RLS.
- Lokal landen E-Mails im Testpostfach (Mailpit), nichts geht nach draussen.

**4. App-Rahmen**
- Desktop/Tablet: einklappbare Seitenleiste mit Kundenlogo-Platz, obere Leiste mit
  Platzhalter für den Bereichswähler und Benutzer-Menü (Profil, Abmelden).
- Smartphone: Tab-Leiste unten.
- **Modul-Register:** Jedes Modul meldet seine Navigationseinträge selbst an (Name, Symbol, Pfad,
  benötigtes Recht). Neue Module docken so an, ohne bestehende zu ändern (Block 5). Die Rechte
  sind bis Etappe 2 nur vorbereitet.
- Platzhalterseiten für Dashboard, Einsatzplanung, Mitarbeiter, Standorte, Organisation,
  Administration und Meine Schichten, jeweils mit dem Hinweis, in welcher Etappe das Modul kommt.
- Plattformbereich `/plattform` mit eigenem Layout, nur für Platform Admins.
- Fehler- und „Kein Zugriff“-Seiten.

**5. Testdaten**
- Demo-Unternehmen „Muster Retail AG“, zunächst ohne Struktur (die folgt ab Etappe 2).
- Testkonten: 1 Platform Admin, 1 Company Admin. Die Zugangsdaten stehen in
  `supabase/dev-accounts.local.md` (nicht im Git).

**6. Tests & CI**
- Vitest: erste Tests für die Zeit-Hilfsfunktionen (Europe/Zurich, Sommer-/Winterzeit).
- pgTAP (`supabase test db`): RLS-Grundtests: Anonym sieht nichts, jeder sieht nur das eigene
  Profil, kein Mandant sieht einen anderen.
- Playwright: Anmelden → App-Rahmen sichtbar → Abmelden, Desktop- und Handy-Ansicht, falsches
  Passwort.
- GitHub Actions: Typprüfung, Lint, Vitest, lokale Supabase + RLS-Tests, Playwright. Sie läuft,
  sobald das Repository auf GitHub liegt.

## Nicht in Etappe 0

Mandantenverwaltung (Etappe 1), Organisationsbaum und Rollen (2), Mitarbeiter und der
Passwortwechsel-Zwang (3), alle fachlichen Module, PWA-Installation (7), Dunkelmodus.

## Abnahme durch dich

1. Ich starte die App in der Vorschau.
2. Du meldest dich als Company Admin an, siehst die Seitenleiste und klickst durch die
   Platzhalter.
3. Handy-Ansicht: Die Tab-Leiste erscheint.
4. Abmelden, danach „Passwort vergessen“: Die E-Mail erscheint im lokalen Testpostfach, und das
   neue Passwort funktioniert.
5. Als Platform Admin anmelden: Der Plattformbereich ist erreichbar, für den Company Admin ist er
   gesperrt.
6. Alle automatischen Tests sind grün (ich zeige dir die Übersicht).

Danach folgen Commit und Pull Request, sobald GitHub verbunden ist.
