# Block 1 – Organisationsstruktur & Mandantenmodell

Status: **freigegeben** (2026-12-19)
Zugehörige Entscheidungen: E1–E8 in [../entscheidungen.md](../entscheidungen.md)

## Ebenen der Plattform

| Ebene | Inhalt | Wer |
|---|---|---|
| Plattform | Mandantenverwaltung, Systemeinstellungen, Lizenzen | Platform Admin |
| Mandant (Unternehmen) | Eigene Einstellungen, Organisationsbaum, Mitarbeiter, Standorte, Einsatzpläne | Benutzer des Unternehmens |

- Die Plattform gehört zu keinem Mandanten.
- Mandanten sind strikt getrennt: Jede Mandantentabelle trägt `company_id`, und RLS ist auf jeder
  Tabelle aktiv.
- Der Platform Admin sieht nur Verwaltungsdaten (Unternehmen, Anzahl Benutzer, Status).
  Auf Kundendaten greift er nur mit **zeitlich begrenzter Freigabe** durch einen Company Admin
  zu. Jeder solche Zugriff wird protokolliert.
- Neue Unternehmen und ihren ersten Company Admin legt der Platform Admin an. In v1 gibt es keine
  Selbstregistrierung und keine Zahlungslogik.

## Organisationsbaum je Mandant

```
Unternehmen (Wurzel)
├── Region Ost                ← Organisationseinheit, Typ "Region"
│   ├── Team Zürich           ← Typ "Team"
│   │   ├── Filiale Bahnhofstrasse   ← Verkaufsstandort
│   │   └── Filiale Oerlikon
│   └── Filiale Winterthur    ← Standort direkt an der Region
└── Region West
    └── …
```

- Organisationseinheiten lassen sich **beliebig tief verschachteln**.
- Jedes Unternehmen pflegt seine eigene Liste von **Ebenentypen** (z. B. Region, Team, Subteam)
  und benennt sie frei.
- **Verkaufsstandorte** sind eigene Objekte und hängen an genau einer Einheit, auf beliebiger
  Ebene.
- Einheiten und Standorte lassen sich **verschieben** (Umorganisation).
- Einheiten und Standorte werden **nur deaktiviert, nie gelöscht**, damit die Historie erhalten
  bleibt.
- Zuständigkeiten (siehe Block 2) werden an einem Knoten vergeben und gelten für den ganzen Ast
  darunter.

## Mitarbeiter im Baum

- Jeder Mitarbeiter ist **entweder** einem Hauptstandort **oder** einem Pool an einer
  Organisationseinheit zugeordnet (Springer und Aushilfen, z. B. für eine ganze Region).
- Ein Einsatz an einem anderen Standort ist eine Eigenschaft der **Schicht**, nicht des
  Mitarbeiters. Die Verankerung bleibt dabei unverändert.

## Rahmenbedingungen

- Zielkunden: mittelgrosse Unternehmen (10–50 Filialen). Kleine Unternehmen sollen ohne
  Zusatzaufwand funktionieren. Grosse werden nicht ausgeschlossen.
- Markt: Schweiz. Daten liegen in der Schweiz oder EU, es gelten das Schweizer Arbeitsgesetz
  (Ruhezeiten) und die kantonalen Feiertage, Zeitzone Europe/Zurich.
- Sprache: v1 nur Deutsch. Alle Texte liegen in Übersetzungsdateien, FR/IT folgen später.

## Technische Leitplanken (vorläufig, Details in Block 7)

- Eine Datenbank mit gemeinsamem Schema, Mandantentrennung über `company_id` + RLS.
- Der Baum wird als Eltern-Verweis plus vorberechnetem Pfad (z. B. `ltree`) gespeichert, damit
  „alles darunter“-Abfragen auch in RLS schnell sind.
- Supabase-Region Zürich (eu-central-2), sofern verfügbar, sonst Frankfurt.
- Audit-Log und Soft-Delete gibt es von Beginn an.

## Offene Punkte für spätere Blöcke

- Wer darf Mitarbeiter aus fremden Ästen einplanen, und was sieht die ausleihende Filiale?
  → Block 2 / Block 6
- Login für Mitarbeiter ohne E-Mail → Block 3
- Temporäres Passwort mit Änderungszwang (gibt es in Supabase nicht von Haus aus) → Block 3
