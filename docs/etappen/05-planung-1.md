# Etappe 5 – Planung I (Detailplan)

Status: **abgenommen** (2026-12-20)
Konzeptbezug: Blöcke 2, 5, 6 · Entscheidungen E27, E34, E36–E38, E42, E71–E75, neu E76–E81

## Ziel

Am Ende von Etappe 5 planen Shopleiter und höher die Schichten ihrer Filialen:
- im **Wochenplan** und in der **Tagesansicht**,
- mit **Schichtvorlagen** und automatischem **Pausenvorschlag**,
- mit einer **Konfliktprüfung**, die warnt und echte Doppelbuchungen verhindert,
- mit **geplanten Stunden im Vergleich zur Sollzeit** pro Woche und Monat.

Alles bleibt in dieser Etappe ein **Entwurf**. Veröffentlichen, Woche kopieren, Drag & Drop,
Ausleihen, E-Mails, Live-Aktualisierung und die Regeln für die Vergangenheit folgen in
Etappe 6. Mitarbeiter sehen ihre Schichten erst nach dem Veröffentlichen (Etappe 6/7).

## Umfang

**1. Wochenplan** (Modul Einsatzplanung, `/planung`)
- Oben: Filiale wählen und Kalenderwoche wechseln (zurück, heute, vor). Die Adresse enthält beide,
  z. B. `/planung?filiale=…&woche=2026-W52`, damit man sie teilen kann.
  - Standard: die Filiale aus dem Bereichswähler, sonst die erste planbare.
- Status der Woche als Etikett: „Entwurf“ (Veröffentlichen folgt in Etappe 6).
- Spaltenköpfe Mo–So: Datum, Öffnungszeiten des Tages, Ausnahme oder Feiertag (aus
  `location_days`, Etappe 4).
- Zeilen:
  - die Mitarbeiter mit Hauptstandort in dieser Filiale, die in der Woche angestellt sind;
  - darunter die Zeile **„Offene Schichten“**.
- Pro Mitarbeiter am Zeilenende: geplante Stunden der Woche und des Monats im Vergleich zur
  Sollzeit, z. B. „31,5 / 33,6 h“. Der Monat ist der Monat des Donnerstags der Woche (wie bei
  der Kalenderwoche). *Beim Bau präzisiert: hervorgehoben (`warning`) wird nur „über Soll bzw.
  Max.“, wie im Designsystem (WeekPlan). Unter Soll ist während der Planung normal und würde
  sonst fast jede Zeile markieren.*
- Zellen zeigen die Schichten als Kärtchen „08:00–14:00“ mit Vorlage und Pause und einem
  Warnzeichen samt Text bei Konflikten. *Beim Bau geändert: ohne Farbe der Vorlage, siehe 4.*
  - Klick auf eine leere Stelle: neue Schicht für diesen Tag und Mitarbeiter.
  - Klick auf eine Schicht: bearbeiten oder löschen.
- Auf dem Handy: eine Liste pro Tag statt Tabelle. Einzelne Schichten lassen sich ändern (Block 5).

**2. Schicht-Dialog**
- Felder:
  - Vorlage als Schnellwahl (Unternehmens- und Filialvorlagen)
  - Beginn, Ende (5-Minuten-Raster, gleicher Tag, Ende höchstens 24:00, E78)
  - Pause in Minuten
  - Mitarbeiter oder „offen“
- **Pausenvorschlag nach Arbeitsgesetz (E34):** bei mehr als 5,5 h 15 Min., mehr als 7 h 30 Min.,
  mehr als 9 h 60 Min. Er wird angepasst, solange der Planer die Pause nicht selbst geändert
  hat.
- Anzeige: Arbeitszeit ohne Pause, z. B. „6 h 30 min Arbeitszeit“.
- **Konflikte live:** Während der Eingabe zeigt der Dialog die Ergebnisse der Prüfung an.
  - Eine Doppelbuchung sperrt das Speichern.
  - Warnungen und Hinweise lassen das Speichern zu. Danach trägt die Schicht ein Warnzeichen
    (E76).

**3. Tagesansicht** (`/planung?…&tag=2026-12-22`)
- Zeitstrahl über die Öffnungszeit samt Vor- und Nachlaufzeit, mit allen Schichten des Tages
  als Balken (eine Zeile pro Person, offene Schichten eigene Zeile).
- Darüber eine Leiste mit der Anzahl anwesender Personen pro halbe Stunde. Lücken während der
  Öffnungszeit sind markiert.
- Klick auf einen Balken öffnet den Schicht-Dialog.

**4. Schichtvorlagen** (E79)
- Felder: Name (z. B. „Früh“), Beginn, Ende, Pause, aktiv. *Beim Bau geändert: keine Farbe.
  Das Designsystem schliesst dekorative Farbe aus („Farbe heisst etwas“); die Schichtkarte zeigt
  stattdessen den Namen der Vorlage. Eine Farbe lässt sich später ohne Umbau ergänzen.*
- **Unternehmensvorlagen** pflegt der Company Admin unter Administration. Sie gelten in allen
  Filialen.
- **Filialvorlagen** pflegt, wer die Filiale planen darf, direkt in der Einsatzplanung
  („Vorlagen verwalten“).
- Vorlagen werden nie gelöscht, nur deaktiviert. Eine Schicht übernimmt die Zeiten der Vorlage
  und merkt sich die Vorlage.

**5. Konfliktprüfung** (E38, E42, E81)

Geprüft wird über **alle Filialen** hinweg. Details zu fremden Filialen werden nicht verraten,
die Meldung lautet z. B. „bereits an einer anderen Filiale eingeplant“.

| Regel | Wirkung |
|---|---|
| Dieselbe Person zur selben Zeit doppelt eingeplant | ⛔ blockiert (auch in der Datenbank) |
| Ruhezeit unter dem Grenzwert (Standard 11 h) zur vorherigen oder nächsten Schicht | ⚠️ Warnung |
| Mehr als die erlaubten Arbeitstage am Stück (Standard 6) | ⚠️ Warnung |
| Wöchentliche Höchstarbeitszeit überschritten (Standard 50 h) | ⚠️ Warnung |
| Pause kürzer als gesetzlich vorgesehen | ⚠️ Warnung |
| Schicht vor Eintritt, nach Austritt oder für einen deaktivierten Mitarbeiter | ⚠️ Warnung |
| Schicht an einem geschlossenen Tag (Feiertag, Ausnahme, keine Öffnungszeit) | ⚠️ Warnung |
| Schicht ausserhalb Öffnungszeit ± Vor- und Nachlaufzeit | ℹ️ Hinweis |
| Geplante Stunden der Woche mehr als die Schwelle (Standard 10 %) über dem Soll bzw. über dem Monatsmaximum bei Stundenlohn | ℹ️ Hinweis |

- Die Regeln sind vereinfacht, wie in Block 6 beschrieben (z. B. keine Verkürzung der Ruhezeit
  auf 8 h). Sie sind eine Planungshilfe, keine Rechtsberatung.
- Die Konflikte werden bei jeder Anzeige neu berechnet, nicht gespeichert. Ändert sich eine
  andere Schicht, stimmt die Warnung trotzdem immer (E81).

**6. Stunden vs. Pensum** (E80)
- Geplant: Arbeitszeit ohne Pause, alle Schichten der Person in allen Filialen.
- Soll Festanstellung: Pensum × Sollarbeitszeit des Unternehmens, **anteilig pro Kalendertag**
  (1/7 der Wochensollzeit pro Tag). So stimmen Eintritt, Austritt und Pensumwechsel mitten in der
  Woche oder im Monat.
- Stundenlohn: geplante Stunden im Monat im Vergleich zu Min./Max.
- Feiertage, Ferien und Absenzen reduzieren das Soll noch nicht (Einschränkung aus Block 6).

**7. Administration** (Company Admin)
- **Planungsregeln** (E77): Ruhezeit (8–24 h), Arbeitstage am Stück (1–13), wöchentliche
  Höchstarbeitszeit (1–80 h), Schwelle für die Stundenabweichung (0–100 %). Vorbelegt mit den
  Standardwerten.
- **Unternehmensvorlagen:** Liste mit Anlegen, Bearbeiten, Deaktivieren.

## Rechte

- Neu `plan.view` und `plan.edit` für Company Admin, Verkaufsleiter, Regionalleiter (Ast) und
  Shopleiter (eigene Filialen).
- Geplant werden in Etappe 5 nur Mitarbeiter mit **Hauptstandort in dieser Filiale**. Ausleihen
  aus anderen Filialen und Pools folgt in Etappe 6.
- Shop-Mitarbeiter sehen in Etappe 5 keine Schichten (nur veröffentlichte, ab Etappe 6).
- Vergangene Schichten darf in Etappe 5 jeder Planer ändern. Die Einschränkung für Shopleiter
  (E40) kommt mit Etappe 6.

## Datenbank (neue Migration)

- **`companies` erweitert:** `rest_hours`, `max_consecutive_days`, `max_weekly_hours`,
  `hours_deviation_pct` mit den Standardwerten.
- **`shift_templates`:** Unternehmen, Standort (leer = für alle), Name, Beginn, Ende, Pause,
  aktiv, Reihenfolge.
- **`plan_weeks`:** Standort, Wochenbeginn (Montag), Status (Entwurf / veröffentlicht /
  geändert), Version. Wird mit der ersten Schicht angelegt; Veröffentlichen folgt in Etappe 6.
- **`shifts`:** Standort, Planwoche, Datum, Beginn, Ende (bis 24:00), Pause, Mitarbeiter (leer =
  offen), Vorlage, Version für spätere gleichzeitige Bearbeitung.
  - **Ausschlussregel** über Mitarbeiter und Zeitraum verhindert Doppelbuchungen, auch bei
    gleichzeitigem Speichern und über alle Filialen.
- **Funktionen:**
  - `app.legal_break(Minuten)` – Pausenvorschlag
  - `public.check_shift(…)` – Prüfung einer geplanten oder bestehenden Schicht (für den Dialog)
  - `public.save_shift(…)`, `public.delete_shift(…)` – mit Rechteprüfung und Audit
  - `public.week_conflicts(Standort, Woche)` – Warnzeichen für alle Schichten einer Woche
  - `public.planned_hours(Mitarbeiter, von, bis)` – geplante Stunden über alle Filialen und
    Sollzeit, nur für Mitarbeiter, die ich planen darf
  - Vorlagen anlegen, ändern, deaktivieren; Planungsregeln speichern
- RLS auf allen neuen Tabellen. Schreiben nur über geprüfte Funktionen. Support: nur lesen.

## Demo-Daten (Muster Retail AG)

- Unternehmensvorlagen: Früh 08:00–14:00, Mittel 10:00–16:00, Spät 13:00–19:30, Ganztag
  09:00–18:30 (Pausen nach Arbeitsgesetz). Filialvorlage in Zürich Bahnhofstrasse: Sonntag
  10:00–18:00.
- Schichten für Zürich Bahnhofstrasse und Zürich Oerlikon in der aktuellen und der nächsten
  Woche, darunter:
  - offene Schichten,
  - eine zu kurze Ruhezeit,
  - eine Schicht am Feiertag (Weihnachten),
  - eine Person deutlich über dem Soll.

## Neue Entscheidungen (nach Freigabe ins Entscheidungslog)

- **E76 Warnungen beim Speichern:** Der Dialog zeigt Warnungen live; Speichern geht ohne
  Rückfrage, die Schicht trägt danach ein Warnzeichen. Verworfen: Bestätigung „Trotzdem
  speichern“.
- **E77 Planungsregeln in der Administration:** Ruhezeit, Arbeitstage am Stück, wöchentliche
  Höchstarbeitszeit und die Schwelle für Stundenabweichungen stellt der Company Admin ab Etappe 5
  ein. Verworfen: vorerst nur Standardwerte.
- **E78 Keine Schichten über Mitternacht in v1:** Eine Schicht endet spätestens um 24:00 am selben
  Tag. Verworfen: Schichten in den Folgetag.
- **E79 Vorlagen nach Ebene:** Unternehmensvorlagen pflegt der Company Admin, Filialvorlagen
  pflegt, wer die Filiale planen darf. Verworfen: nur Company Admin; alle Planer alles.
- **E80 Sollzeit anteilig pro Kalendertag:** Die Wochensollzeit wird zu je 1/7 auf die
  Kalendertage verteilt. So stimmen Wochen- und Monatswerte auch bei Eintritt, Austritt und
  Pensumwechsel mitten in der Periode.
- **E81 Konflikte werden berechnet, nicht gespeichert:** Warnungen entstehen bei jeder Anzeige
  neu aus den aktuellen Schichten. Nur die Doppelbuchung sichert zusätzlich eine
  Datenbankregel.

## Tests

- **pgTAP (RLS), pro Rolle mit Gegenproben:**
  - Shopleiter plant seine Filialen, aber keine fremde Filiale und keine Mitarbeiter anderer
    Filialen. Regionalleiter plant im Ast.
  - Shop-Mitarbeiter sieht keine Schichten. Mandantentrennung. Support: nur lesen.
  - Doppelbuchung wird abgelehnt, auch über zwei Filialen hinweg.
  - Zeiten: Ende vor Beginn, über 24:00 und ausserhalb des Rasters werden abgelehnt.
  - `check_shift` meldet jede Regel der Tabelle mindestens einmal korrekt.
  - `planned_hours`: anteiliges Soll bei Pensumwechsel und Eintritt mitten in der Woche.
  - Vorlagen: Company Admin pflegt Unternehmensvorlagen, Shopleiter nur Filialvorlagen.
- **Vitest:** Pausenvorschlag, Arbeitszeit, Kalenderwochen (`2026-W53` und Jahreswechsel),
  Belegung pro halbe Stunde, Textdarstellung der Stunden.
- **Playwright:**
  1. Der Shopleiter legt im Wochenplan eine Schicht mit Vorlage an; die Pause wird
     vorgeschlagen, die Stunden am Zeilenende stimmen.
  2. Eine Doppelbuchung wird im Dialog angezeigt, und Speichern ist gesperrt.
  3. Eine Schicht mit zu kurzer Ruhezeit lässt sich speichern und trägt ein Warnzeichen.
  4. Eine offene Schicht wird einem Mitarbeiter zugewiesen.
  5. Die Tagesansicht zeigt die Balken und eine Lücke.
  6. Der Shopleiter legt eine Filialvorlage an. Der Company Admin ändert eine Planungsregel und
     eine Unternehmensvorlage.
  7. Auf dem Handy erscheint der Plan als Tagesliste; eine Schicht lässt sich ändern.
- Alle Tests aus Etappe 0 bis 4 bleiben grün.

## Abnahme durch dich

1. Als Shopleiter den Wochenplan von Zürich Bahnhofstrasse öffnen, Schichten mit Vorlage anlegen,
   ändern und löschen.
2. Die Warnzeichen der Demo-Schichten ansehen (Ruhezeit, Feiertag, Stunden über Soll).
3. Eine Doppelbuchung versuchen und die Sperre sehen.
4. Die Tagesansicht eines Tages öffnen.
5. Als Company Admin eine Planungsregel ändern und die Wirkung im Plan sehen.
6. Alle automatischen Tests sind grün.
