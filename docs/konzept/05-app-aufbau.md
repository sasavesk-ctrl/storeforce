# Block 5 – Grober App-Aufbau

Status: **freigegeben** (2026-12-19)
Zugehörige Entscheidungen: E30–E33 in [../entscheidungen.md](../entscheidungen.md)

## Zwei getrennte Bereiche

1. **Mandanten-App:** für alle Benutzer eines Unternehmens.
2. **Plattformbereich:** nur für Platform Admins, mit eigenem Einstieg und eigener Navigation.
   Mandantendaten sind von hier aus nur mit aktiver Support-Freigabe erreichbar (E6). Während
   einer Freigabe zeigt ein farbiges Banner deutlich „Support-Zugriff auf <Unternehmen>“.

## Module der Mandanten-App

| Modul | Inhalt v1 | Sichtbar für |
|---|---|---|
| **Meine Schichten** | eigene veröffentlichte Einsätze (auch an fremden Filialen), Filialplan der eigenen Filiale | alle, die als Mitarbeiter verknüpft sind |
| **Dashboard** | Warnungen und Kennzahlen im eigenen Bereich | Shopleiter und höher |
| **Einsatzplanung** | Wochenplan pro Filiale, Tagesansicht, Entwurf/Veröffentlichen | Shopleiter und höher |
| **Mitarbeiter** | Liste, Stammdaten, Anstellung/Pensum, Konto & Rollen | Shopleiter (lesend) und höher |
| **Verkaufsstandorte** | Stammdaten, Öffnungszeiten, Ausnahmen, Feiertage | Shopleiter (lesend) und höher |
| **Organisation** | Organisationsbaum, Ebenentypen | Shopleiter (lesend, eigener Pfad) und höher |
| **Administration** | Mandanteneinstellungen, Rollenbezeichnungen, Sollarbeitszeit, Support-Freigabe, Audit-Log | Company Admin (Audit-Log lesend auch Verkaufsleiter) |
| **Profil** | eigene Daten, Passwort ändern, Abmelden | alle |

## Navigation

- **Desktop/Tablet:** Seitenleiste links, einklappbar auf Symbole. Oben eine schmale Leiste mit
  **Bereichswähler** (siehe unten), Benutzer-Menü und später Benachrichtigungen.
- **Smartphone:** Tab-Leiste unten mit höchstens 5 Einträgen, je nach Rolle:
  - Shop-Mitarbeiter: *Meine Schichten · Filialplan · Profil*
  - Shopleiter: *Plan · Meine Schichten · Team · Mehr*
  - Regionalleiter und höher: *Dashboard · Plan · Team · Mehr*
- Module ohne Berechtigung werden **ausgeblendet**, nicht nur deaktiviert. Die Datenbank prüft
  trotzdem jeden Zugriff (RLS).

## Bereichswähler

Wer für mehrere Filialen oder Einheiten zuständig ist (E11), wählt oben, *welchen* Bereich er
gerade sieht (z. B. „Filiale ZH-01“ oder „Region Ost – alle Filialen“). Die Auswahl gilt
modulübergreifend und bleibt beim nächsten Login erhalten. Wer nur einen Bereich hat, sieht keinen
Wähler.

## Startseite nach dem Login

| Rolle | Startseite |
|---|---|
| Shop-Mitarbeiter | Meine Schichten |
| Shopleiter | Einsatzplanung – Wochenplan der eigenen Filiale (aktuelle Woche) |
| Regionaler Verkaufsleiter, Verkaufsleiter, Company Admin | Dashboard |
| Platform Admin | Plattformbereich – Mandantenübersicht |

## Dashboard v1 (Inhalt pro Bereich)

- Unbesetzte Schichten der nächsten 14 Tage
- Konflikte und Hinweise (Doppelbuchungen, Schichten an geschlossenen Tagen oder ausserhalb der
  Toleranz)
- Pläne im Entwurf, die noch nicht veröffentlicht sind (pro Filiale und Woche)
- Geplante Stunden gegenüber Pensum pro Mitarbeiter (sobald die Stundenberechnung kommt)
- Schnellzugriffe: „Plan dieser Woche“, „Mitarbeiter anlegen“

## Einsatzplanung – Ansichten (Details in Block 6)

- **Hauptansicht: Wochenplan pro Filiale.** Zeilen sind Mitarbeiter, Spalten Wochentage, Zellen
  Schichten. Ausgeliehene Mitarbeiter erscheinen in einem eigenen Abschnitt.
- **Tagesansicht:** ein Zeitstrahl über die Öffnungszeiten, der zeigt, wann wie viele Personen da
  sind.
- **Später:** eine filialübergreifende Übersicht für Regionalleiter.

## Mobile & Installation

- Eine Codebasis, voll responsive.
- Als **PWA** auf den Homescreen installierbar (Icon, Vollbild). Push-Benachrichtigungen
  lassen sich später darauf aufbauen.
- **Mobile Priorität:** Meine Schichten und Filialplan lesen. Planen geht mobil eingeschränkt
  (einzelne Schicht ändern). Die volle Planung ist für Tablet und Desktop gedacht.

## Erweiterbarkeit

- Jedes Modul ist in sich abgeschlossen (eigener Ordner, eigene Rechte, eigene Navigationseinträge).
- Neue Module (Ferien, Absenzen, Zeiterfassung …) registrieren sich in der Navigation, ohne
  bestehende Module zu ändern.
