# Block 6 – Einsatzplanung

Status: **freigegeben** (2026-12-19)
Zugehörige Entscheidungen: E34–E42 in [../entscheidungen.md](../entscheidungen.md)

## Begriffe

- **Schicht:** Standort, Datum, Beginn, Ende, Pause (Minuten) und optional ein Mitarbeiter.
  Ohne Mitarbeiter ist sie eine **offene Schicht** (unbesetzt).
- **Wochenplan:** alle Schichten einer Filiale in einer Kalenderwoche (Mo–So). Er ist die Einheit für
  Entwurf und Veröffentlichung.
- **Schichtvorlage:** Name (z. B. „Früh“), Beginn, Ende, Pause (ohne Farbe, siehe Etappe 5). Sie dient als Schnellauswahl
  beim Planen.

Schichten haben in v1 **keine Tätigkeit/Funktion**, nur Zeiten und Person (E37).

## Pausen

- Die Pause wird beim Anlegen **automatisch nach Arbeitsgesetz** vorgeschlagen:
  > 5,5 h → 15 Min., > 7 h → 30 Min., > 9 h → 60 Min. (bezogen auf die Arbeitszeit)
- Der Planer kann sie pro Schicht ändern. Eine zu kurze Pause löst einen Hinweis aus.
- Gerechnet wird die **Arbeitszeit ohne Pause**.

## Entwurf & Veröffentlichung

```
 Entwurf ──veröffentlichen──▶ Veröffentlicht ──ändern──▶ Veröffentlicht, Änderungen offen
    ▲                                                          │
    └──────────────────────── erneut veröffentlichen ◀────────┘
```

- Status pro **Filiale × Woche**: *Entwurf*, *Veröffentlicht* oder *Veröffentlicht mit offenen
  Änderungen*.
- Mitarbeiter sehen immer **nur die zuletzt veröffentlichte Fassung**. Halbfertige Umplanungen
  sehen sie nicht.
- Beim (erneuten) Veröffentlichen:
  - Betroffene Mitarbeiter mit Konto erhalten eine **E-Mail** („Dein Plan für KW 12 wurde
    veröffentlicht/geändert“ + Link). Die E-Mail enthält keine Plandetails (Datenschutz).
  - Neue oder geänderte Schichten sind in „Meine Schichten“ **markiert**, bis sie angesehen wurden.
- Jede Veröffentlichung wird als unveränderliche Fassung gespeichert (wer, wann, was). So bleibt
  nachvollziehbar, was Mitarbeitern zu welchem Zeitpunkt mitgeteilt war.

## Planungsfunktionen v1

**Wochenplan (Hauptansicht)**
- Zeilen: eigene Mitarbeiter der Filiale, darunter **ausgeliehene Mitarbeiter** und eine Zeile
  **„Offene Schichten“**.
- Spalten: Mo–So mit Öffnungszeiten, Ausnahmen und Feiertagen im Spaltenkopf.
- Pro Mitarbeiter: geplante Stunden der Woche im Vergleich zur Sollzeit.

**Tagesansicht:** Zeitstrahl über die Öffnungszeiten mit allen Schichten des Tages. Lücken sind
auf einen Blick sichtbar.

**Drag & Drop**
- Schicht auf einen anderen Tag oder Mitarbeiter ziehen: verschieben
- Mit gedrückter Taste (Alt/⌥) ziehen: kopieren
- Vorlage aus der Vorlagenleiste in eine Zelle ziehen: neue Schicht
- Schicht in „Offene Schichten“ ziehen: Zuweisung aufheben
- Auf Touch-Geräten: Tippen öffnet einen Dialog, Drag & Drop ist nur auf Desktop und Tablet
  vorgesehen.

**Schichtvorlagen:** auf Unternehmensebene (gelten überall) und pro Filiale.

**Woche kopieren:** Eine bestehende Woche wird als Entwurf in eine Zielwoche übernommen.
Schichten an geschlossenen Tagen, mit deaktivierten oder ausgetretenen Mitarbeitern oder mit
Doppelbuchungen werden **übersprungen bzw. als offene Schicht angelegt**. Danach zeigt ein
Bericht, was angepasst wurde.

**Stunden vs. Pensum**
- Sollzeit pro Woche = Pensum % × Sollarbeitszeit des Mandanten (z. B. 80 % × 42 h = 33,6 h).
- Anzeige pro Woche und pro Monat: geplant / Soll / Differenz, farblich markiert.
- Stundenlöhner: geplante Stunden im Vergleich zu Min./Max. pro Monat.
- Gezählt werden **alle** Schichten eines Mitarbeiters, auch an fremden Filialen.
- **Einschränkung v1:** Feiertage, Ferien und Absenzen reduzieren die Sollzeit noch nicht. Das
  kommt mit dem Absenzen- und Saldenmodul.

## Konfliktprüfung

Geprüft wird über **alle Standorte** hinweg, also auch bei ausgeliehenen Mitarbeitern.

| Regel | Wirkung |
|---|---|
| Dieselbe Person zur selben Zeit doppelt eingeplant (auch an zwei Filialen) | ⛔ **blockiert** |
| Ruhezeit < 11 h zwischen zwei Schichten | ⚠️ Warnung |
| Mehr als 6 Arbeitstage am Stück | ⚠️ Warnung |
| Wöchentliche Höchstarbeitszeit überschritten (Mandanteneinstellung, Standard 50 h) | ⚠️ Warnung |
| Pause kürzer als gesetzlich vorgesehen | ⚠️ Warnung |
| Schicht vor Eintritt oder nach Austritt | ⚠️ Warnung |
| Schicht an einem geschlossenen Tag | ⚠️ Warnung |
| Schicht ausserhalb Öffnungszeit ± Vor-/Nachlaufzeit | ℹ️ Hinweis |
| Geplante Stunden deutlich über/unter Soll bzw. Min./Max. | ℹ️ Hinweis |

- Warnungen kann der Planer bewusst übergehen. Sie bleiben an der Schicht sichtbar und erscheinen
  auf dem Dashboard.
- Die Regeln des Arbeitsgesetzes sind **vereinfacht** umgesetzt (z. B. ist eine Verkürzung der
  Ruhezeit auf 8 h einmal pro Woche erlaubt). Ziel ist eine Hilfe für den Planer, keine
  Rechtsberatung. Die Schwellen sind pro Mandant einstellbar.

## Vergangenheit

- Shopleiter können Schichten **bis zum Ende des jeweiligen Tages** ändern.
- Danach dürfen nur Regionale Verkaufsleiter und höher korrigieren.
- Jede Korrektur an vergangenen Schichten wird im Audit-Log protokolliert.

## Gleichzeitiges Bearbeiten

Shopleiter und Regionalleiter können dieselbe Woche zur gleichen Zeit planen. Änderungen anderer
erscheinen live im Plan. Wurde eine Schicht inzwischen von jemand anderem geändert, wird das
Speichern abgelehnt und mit Hinweis neu geladen. So geht nichts still verloren.

## Später (Datenmodell vorbereitet)

Mindestbesetzung (erste Etappe nach v1) · Tätigkeiten/Funktionen · filialübergreifende
Regionsansicht · Verfügbarkeiten und Wünsche · Schichttausch · Genehmigung beim Ausleihen ·
automatische Planungsvorschläge.

## Technische Umsetzung (vorläufig)

- `plan_weeks` (Standort, Woche, Status, Version), `shifts` (Arbeitsstand), `plan_publications`
  (unveränderliche Fassung je Veröffentlichung, daraus lesen die Mitarbeiter),
  `shift_templates`.
- Doppelbuchungen werden zusätzlich in der Datenbank verhindert (Ausschluss-Constraint über
  Mitarbeiter + Zeitraum), damit auch gleichzeitige Speicherungen sicher sind.
- Die Konfliktprüfung läuft serverseitig als zentrale Funktion, die das UI und die
  Kopierfunktion gemeinsam nutzen.
- Versand der E-Mails über einen Mail-Dienst (Anbieter: Block 7).
