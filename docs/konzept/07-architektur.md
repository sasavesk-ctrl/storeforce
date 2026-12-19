# Block 7 – Technische Architektur

Status: **freigegeben** (2026-12-19)
Zugehörige Entscheidungen: E43–E47 in [../entscheidungen.md](../entscheidungen.md)

## Überblick

```
 Browser / PWA (Desktop, Tablet, Handy)
        │  HTTPS
        ▼
 Next.js-App auf Vercel (Serverfunktionen in Frankfurt, fra1)
   ├─ Seiten & UI (React, Server Components)
   ├─ Server Actions: alle schreibenden Abläufe, Validierung, Konfliktprüfung
   └─ geschützte Admin-Abläufe (Benutzer anlegen, Passwort-Reset) mit Service-Key nur serverseitig
        │
        ▼
 Supabase (Region Zürich, eu-central-2)
   ├─ Postgres + Row Level Security (Mandantentrennung, Rolle × Knoten)
   ├─ Auth (E-Mail + Passwort, temporäre Passwörter, Einladungen)
   ├─ Realtime (Live-Aktualisierung im Wochenplan)
   └─ Datenbankfunktionen (Berechtigungen, Doppelbuchungs-Sperre, Audit-Trigger)
        │
        ▼
 E-Mail-Dienst (austauschbar, Anbieter vor dem Livegang)
```

## Technologie-Stack

| Bereich | Wahl | Begründung |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript (strict)** | bewährt mit Supabase, serverseitige Logik sicher eingebaut, bekannt aus acquisition-studio |
| Datenbank, Auth, RLS | **Supabase** | gesetzt (Vorgabe) |
| Validierung | Zod | gleiche Regeln für Formulare und Server |
| Übersetzungen | next-intl | Texte in `messages/de.json`, FR/IT später (E8) |
| Drag & Drop | dnd-kit | zugänglich, touch-fähig, gut gepflegt |
| Datum/Zeit | date-fns + Zeitzone Europe/Zurich | korrekte Sommer- und Winterzeit |
| UI-Bausteine | Tailwind CSS + shadcn/ui (Details in Block 8) | modern, anpassbar, kein Fremd-Look |
| PWA | Web-App-Manifest + Service Worker | installierbar, Push-Benachrichtigungen später |

Die konkreten Versionen werden bei der Einrichtung festgelegt. Bei Next.js prüfen wir die
mitgelieferte Dokumentation der installierten Version, weil sich die APIs zwischen den Versionen
deutlich unterscheiden.

## Datenstandort & Datenschutz

- **Datenbank:** Supabase-Region **Zürich (eu-central-2)**. Die Verfügbarkeit wird beim
  Anlegen des Projekts bestätigt, Ausweichregion ist Frankfurt.
- **App-Server:** Vercel, Serverfunktionen in **Frankfurt (fra1)**.
- Vercel und Supabase sind US-Unternehmen. Sie sind mit Auftragsverarbeitungsvertrag (DPA) und
  Standardvertragsklauseln nDSG-konform. Das muss in die Datenschutzerklärung und die
  Kundenverträge (Liste der Unterauftragsverarbeiter).
- Ein späterer Wechsel zu einem Schweizer Hoster bleibt möglich, Next.js läuft auch per Docker.

## Umgebungen

| Umgebung | Zweck | Datenbank |
|---|---|---|
| **Lokal** | Entwicklung, automatisierte Tests | Supabase lokal (Docker), Testdaten aus Seed-Datei |
| **Staging** | Abnahme durch dich, Test echter Abläufe (E-Mail, Login) | eigenes Supabase-Projekt, nur Testdaten |
| **Produktion** | Kunden | eigenes Supabase-Projekt (Pro-Plan, tägliche Backups + Point-in-Time-Recovery) |

- Datenbankänderungen laufen **ausschliesslich über versionierte Migrationen** im Repository,
  nie per Hand in Staging oder Produktion.
- Reihenfolge: lokal → Staging → Produktion.

## Sicherheit von Beginn an

- RLS auf **jeder** Tabelle, Standard ist „kein Zugriff“. Zugriff wird nur über die
  Berechtigungsfunktionen (Rolle × Knoten) gewährt.
- Der Service-Key liegt nur serverseitig, nie im Browser.
- Jede schreibende Aktion wird serverseitig validiert und berechtigungsgeprüft, zusätzlich zu
  RLS.
- **Audit-Log** per Datenbank-Trigger: wer hat wann was geändert, inklusive Support-Zugriffe
  und Passwort-Resets.
- Zwei-Faktor-Anmeldung für Platform Admins ab Livegang, für Company Admins optional.
- Sicherheits-Header (CSP u. a.), Login-Rate-Limits über Supabase, Prüfung gegen geleakte
  Passwörter.

## Qualität & Tests

| Ebene | Werkzeug | Was |
|---|---|---|
| Regeln & Logik | Vitest | Pausen, Stunden vs. Pensum, Konfliktregeln, Woche kopieren |
| Berechtigungen | pgTAP (SQL-Tests) | pro Rolle und Mandant: darf / darf nicht, inklusive Mandantentrennung |
| Abläufe | Playwright | Login mit Passwortwechsel, Planen, Veröffentlichen, Ausleihen, mobile Ansicht |
| Statisch | TypeScript, ESLint | bei jeder Änderung |

- **CI (GitHub Actions):** Bei jedem Pull Request laufen Typprüfung, Lint, Unit-, RLS- und
  E2E-Tests. Ein Merge ist nur möglich, wenn alles grün ist. Das schützt bestehende Module bei
  Erweiterungen.
- Fehlerüberwachung (z. B. Sentry, EU-Region) kommt vor dem Livegang dazu.

## Projektstruktur (modular)

```
src/
  app/                 Routen (Mandanten-App, Plattformbereich, Login)
  modules/
    organisation/      je Modul: UI, Server Actions, Abfragen, Regeln, Tests
    standorte/
    mitarbeiter/
    planung/
    administration/
    plattform/
  lib/                 gemeinsame Bausteine (Supabase-Clients, Berechtigungen, Audit, i18n)
  components/ui/       Designsystem-Komponenten (Block 8)
supabase/
  migrations/          versionierte Datenbankänderungen
  tests/               RLS-Tests
  seed.sql             Testdaten (Demo-Unternehmen mit Regionen, Filialen, Mitarbeitern)
docs/                  Konzept & Entscheidungen
```

## Voraussetzungen auf deinem Mac

- Node.js ✅ (installiert)
- **Docker Desktop** (oder OrbStack) ❌ noch nicht installiert, nötig für die lokale Supabase
- Supabase CLI: kommt als Projekt-Abhängigkeit mit, keine globale Installation nötig
- Später: GitHub-Repository (privat), Supabase-Konto (Staging + Prod), Vercel-Konto

## Laufende Kosten (ca., Stand Ende 2026, vor Livegang prüfen)

- Supabase Pro: ca. 25 USD/Monat für Produktion. Staging kann im Gratis-Plan laufen, wird dort
  aber bei Inaktivität pausiert.
- Vercel Pro: ca. 20 USD/Monat pro Entwickler-Sitz. Der Gratis-Plan ist für kommerzielle
  Nutzung nicht zulässig.
- E-Mail-Dienst: in der Startphase meist gratis oder wenige Franken pro Monat.
