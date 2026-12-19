# Block 9 – Umsetzungs-Etappen

Status: **freigegeben** (2026-12-19)
Zugehörige Entscheidungen: E52–E54 in [../entscheidungen.md](../entscheidungen.md)

## Arbeitsweise pro Etappe

1. **Detailplan:** kurzer Plan der Etappe (Umfang, Datenbank, Bildschirme, Tests) zur Freigabe.
2. **Bau:** eigener Branch, Umsetzung plus automatisierte Tests (Regeln, RLS, Abläufe) und
   Prüfung im Browser.
3. **Abnahme:** Claude zeigt, was ausprobiert werden kann. Der Nutzer testet und gibt frei.
4. **Abschluss:** Commit, Pull Request auf GitHub mit grüner CI, Merge, Konzeptdokumente
   aktualisiert.

Bestehende Module müssen nach jeder Etappe unverändert funktionieren (alle Tests grün).

## Etappen v1

| # | Etappe | Inhalt | Konzept |
|---|---|---|---|
| 0 | Grundgerüst | Next.js + TypeScript, lokale Supabase, Login/Logout, App-Rahmen (Seitenleiste, Tab-Leiste, Bereichswähler-Platzhalter), Designsystem-Tokens im Code, i18n, Audit-Grundlage, CI | 5, 7, 8 |
| 1 | Mandanten & Plattform | Unternehmen anlegen und verwalten, erster Company Admin, Plattformbereich, Support-Freigabe mit Protokoll | 1 |
| 2 | Organisation & Rechte | Organisationsbaum, Ebenentypen, Rollenzuweisungen (Rolle × Knoten), Berechtigungsfunktionen, RLS-Tests pro Rolle, Rollenbezeichnungen | 1, 2 |
| 3 | Mitarbeiter & Konten | Mitarbeiter-Stammdaten, Anstellung/Pensum mit Historie, Konto mit temporärem Passwort bzw. Einladung, Passwortwechsel-Zwang, Reset, Deaktivierung | 3 |
| 4 | Standorte | Stammdaten, Öffnungszeiten mit Gültigkeit, Ausnahmen, Feiertage pro Kanton | 4 |
| 5 | Planung I | Wochenplan und Tagesansicht, Schichten anlegen/ändern, Vorlagen, Pausenvorschlag, Konfliktprüfung, Doppelbuchungssperre, Stunden vs. Pensum | 6 |
| 6 | Planung II | Drag & Drop, Woche kopieren, Ausleihen, Entwurf/Veröffentlichen mit Fassungen, E-Mails (Testpostfach), Live-Aktualisierung, Regeln für die Vergangenheit | 6 |
| 7 | Meine Schichten, Dashboard, PWA | mobile Mitarbeitersicht, Filialplan, rollenabhängige Startseiten, Dashboard-Warnungen, installierbar | 5 |
| 8 | Livegang-Vorbereitung | Staging/Produktion, Mail-Anbieter, Zwei-Faktor für Admins, Monitoring, Datenschutzerklärung/AVV-Liste, Last- und Sicherheitstest | 7 |

**Nach v1:** 1. Mindestbesetzung · danach nach Priorität: Ferien/Absenzen, Salden, Zeiterfassung,
Genehmigungen, Benachrichtigungen, Reporting, automatische Planungsvorschläge.

## Testdaten

Ein Demo-Unternehmen „Muster Retail AG“ mit 3 Regionen, Teams, ca. 15 Filialen in verschiedenen
Kantonen, ca. 80 Mitarbeitern (Fest und Stundenlohn, Springer-Pool) und je einem Testkonto pro
Rolle. Die Daten sind frei erfunden und werden mit der Datenbank-Seed-Datei erzeugt.

## Voraussetzungen vor Etappe 0

- [ ] Docker Desktop oder OrbStack installieren (für die lokale Supabase)
- [ ] GitHub-Konto vorhanden, privates Repository `storeforce` anlegen
- [ ] GitHub CLI (`gh`) installieren und anmelden (oder Repository im Browser anlegen)
- [ ] Git-Name und E-Mail für Commits einrichten
