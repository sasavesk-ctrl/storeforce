# Block 4 – Verkaufsstandorte

Status: **freigegeben** (2026-12-19)
Zugehörige Entscheidungen: E24–E29 in [../entscheidungen.md](../entscheidungen.md)

## Stammdaten (v1)

- Name (Pflicht)
- Filialnummer/Kürzel (Pflicht, eindeutig pro Unternehmen, z. B. „ZH-01“). Wird in engen
  Planansichten und für spätere Schnittstellen verwendet.
- Adresse: Strasse, PLZ, Ort
- Kanton (Pflicht, steuert die Feiertage)
- Organisatorische Zuteilung: genau eine Organisationseinheit, auf beliebiger Ebene (E2)
- Vor- und Nachlaufzeit für Schichten (Standard z. B. 30 / 30 Min., pro Standort einstellbar)
- Status: aktiv / deaktiviert

Später: Kontakt, Standorttyp, Notizen, Eröffnungs- und Schliessungsdatum.

## Reguläre Öffnungszeiten

- Pro Wochentag **eine oder mehrere Zeitspannen** (z. B. 09:00–12:00 und 13:30–18:30) oder
  „geschlossen“.
- Ein Öffnungszeiten-Satz gilt **ab einem Datum**. So können künftige Änderungen (z. B.
  Winterzeiten) vorab erfasst werden, und die Historie bleibt nachvollziehbar.
- Zeiten über Mitternacht sind in v1 nicht vorgesehen, für den Detailhandel ist das selten.

## Ausnahmen

| Art | Beispiel | Wirkung |
|---|---|---|
| Geschlossen (ein Tag) | Feiertag, Inventur | keine Öffnung an diesem Tag |
| Abweichende Zeiten (ein Tag) | Sonntagsverkauf, 24.12. verkürzt | ersetzt die regulären Zeiten des Tages |
| Zeitraum | Betriebsferien, Umbau | geschlossen oder abweichende Zeiten über mehrere Tage |

- Eine Ausnahme gilt immer **vor** den regulären Zeiten.
- Jede Ausnahme hat eine Bezeichnung, die im Plan angezeigt wird (z. B. „Sonntagsverkauf“).

## Feiertage

- Die gesetzlichen und üblichen Feiertage werden **pro Kanton** automatisch vorgeschlagen,
  bewegliche Feiertage (Ostern, Auffahrt, Pfingsten) berechnet das System.
- Das Unternehmen kann pro Standort jeden Feiertag **bestätigen, ändern** (z. B. trotzdem geöffnet
  mit abweichenden Zeiten) **oder ergänzen** (lokale Feiertage wie Sechseläuten-Nachmittag).
- Ein Feiertag wird technisch als Ausnahme gespeichert. So gibt es für die Planung nur eine
  einzige Logik.
- **Hinweis:** Die Feiertage unterscheiden sich in der Schweiz teils sogar nach Gemeinde. Deshalb
  bleibt die automatische Liste ein *Vorschlag*, verbindlich ist die Pflege durch das Unternehmen.

## Bezug zur Einsatzplanung

- Die Öffnungszeiten inklusive Ausnahmen bilden den Rahmen der Planansicht pro Tag.
- Schichten innerhalb von Öffnungszeit ± Vor- und Nachlaufzeit sind normal. Schichten
  ausserhalb sind erlaubt, lösen aber einen Hinweis aus.
- Ist ein Tag geschlossen, erscheint bei geplanten Schichten eine Warnung (z. B. wenn ein
  Feiertag nachträglich erfasst wurde).
- Deaktivierte Standorte sind nicht mehr planbar, bestehende Pläne bleiben als Historie
  erhalten.

## Wer darf was

Siehe Matrix in Block 2: Standorte anlegen, verschieben und deaktivieren dürfen Verkaufsleiter und
höher. Stammdaten, Öffnungszeiten, Ausnahmen und Feiertage pflegen Regionale Verkaufsleiter und
höher. Shopleiter und Mitarbeiter sehen sie.

## Technische Umsetzung (vorläufig)

- `locations`, `opening_hours` (Standort, gültig ab, Wochentag, von, bis),
  `location_exceptions` (Standort, Datum von/bis, Art, Zeiten, Bezeichnung, Quelle
  „Feiertag/manuell“).
- Feiertagsvorlagen pro Kanton als gepflegte Referenzdaten auf Plattformebene, mit Berechnung
  der beweglichen Feiertage.
- Alle Zeiten in Ortszeit Europe/Zurich, Sommer- und Winterzeit sauber behandelt.
