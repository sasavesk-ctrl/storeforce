# Etappe 4 – Standorte (Detailplan)

Status: **abgenommen** (2026-12-20)
Konzeptbezug: Blöcke 2, 4, 5 · Entscheidungen E2, E4, E24–E29, E64, neu E71–E75

## Ziel

Am Ende von Etappe 4 kennt storeforce für jede Filiale:
- die Stammdaten mit Adresse und Kanton,
- die Öffnungszeiten pro Wochentag, gültig ab einem Datum,
- Ausnahmen wie Inventur oder Sonntagsverkauf,
- die Feiertage ihres Kantons.

Eine einzige Datenbankfunktion beantwortet die Frage „Wann ist diese Filiale an diesem Tag
offen?“. Die Planung ab Etappe 5 nutzt genau diese Funktion.

Regionalleiter und höher pflegen die Filialen in ihrem Ast. Shopleiter sehen ihre Filialen nur
lesend. Shop-Mitarbeiter sehen Adresse und Öffnungszeiten ihrer eigenen Filiale.

## Umfang

**1. Standortliste** (Modul Standorte, `/standorte`, E73)
- Spalten: Kürzel, Name, Ort, Kanton, Einheit, „Heute“ (z. B. „09:00–19:00“ oder „Geschlossen ·
  Stephanstag“), Status.
- Filter: Suche nach Name, Kürzel oder Ort; Status aktiv / deaktiviert.
- Der Bereichswähler oben schränkt die Liste auf den gewählten Ast ein.
- Auf dem Handy erscheint die Liste als Karten.
- „Neuer Standort“ führt in die Organisation, denn Anlegen, Verschieben und Deaktivieren
  bleiben dort (Etappe 2).

**2. Detailseite** (`/standorte/[id]`)
- Kopf: Name, Kürzel, Status. Dazu ein Link „In der Organisation öffnen“ und umgekehrt in der
  Organisation ein Link „Standort bearbeiten“.
- **Vorschau „Nächste 14 Tage“:** eine Leiste mit den tatsächlichen Öffnungszeiten pro Tag,
  inklusive Ausnahmen und Feiertagen. Damit sieht man sofort, was die Planung später sieht.
- **Stammdaten** (E28):
  - Name, Kürzel (eindeutig im Unternehmen)
  - Strasse, PLZ, Ort
  - Kanton (Pflicht, Auswahl der 26 Kantone)
  - Vor- und Nachlaufzeit für Schichten in Minuten (Standard 30 / 30, 0–240)
- **Öffnungszeiten** (E24, E74):
  - Ein Satz gilt ab einem Datum. Pro Wochentag gibt es bis zu drei Zeitspannen oder
    „geschlossen“, z. B. 09:00–12:00 und 13:30–18:30.
  - Hilfen im Formular: „Montag auf Mo–Fr übernehmen“, Zeiten im 5-Minuten-Raster.
  - Die Zeitspannen eines Tages dürfen sich nicht überschneiden. Zeiten über Mitternacht gibt es
    nicht.
  - Neue Zeiten sind ein neuer Satz ab Datum, z. B. Winterzeiten ab 1.11. Nur der jüngste Satz
    lässt sich korrigieren oder löschen; ältere sind gesperrt, wie bei der Anstellung.
  - Die Detailseite zeigt den aktuellen Satz als Wochenübersicht und darunter die Historie.
- **Ausnahmen** (E26):
  - Art: geschlossen oder abweichende Zeiten.
  - Ein Tag oder ein Zeitraum (höchstens ein Jahr). Bei einem Zeitraum gelten die gleichen
    Zeiten an jedem Tag.
  - Bezeichnung (Pflicht), z. B. „Inventur“. Sie erscheint später im Plan.
  - Ausnahmen derselben Filiale dürfen sich nicht überschneiden.
  - Liste: kommende Ausnahmen zuerst, vergangene eingeklappt. Bearbeiten und löschen ist
    jederzeit möglich, denn es gibt noch keine Schichten, die davon abhängen.
- **Feiertage** (E25, E71):
  - Liste der Feiertage des Kantons für ein wählbares Jahr (Standard: aktuelles Jahr, Wechsel
    vor/zurück).
  - Jeder Feiertag gilt **automatisch als geschlossen**, markiert mit „automatisch“.
  - Pro Feiertag lässt sich wählen:
    - geschlossen (Standard)
    - geöffnet mit abweichenden Zeiten
    - reguläre Öffnungszeiten (Feiertag gilt hier nicht)
  - Die Wahl gilt für dieses Datum. Für das nächste Jahr gilt wieder der Standard.
  - Lokale Feiertage (z. B. Sechseläuten-Nachmittag) erfasst man als Ausnahme. Diese ist mit dem
    Zeichen „Feiertag“ markiert.
- Wer nur lesen darf, sieht alles ohne Schaltflächen.

**3. Shop-Mitarbeiter: „Meine Filiale“**
- Auf der Seite „Mein Profil“ erscheint ein Abschnitt mit Adresse und Öffnungszeiten der
  nächsten 7 Tage der eigenen Filiale. Bei Pool-Mitarbeitern fehlt der Abschnitt.

**4. Anpassungen in der Organisation**
- Der Dialog „Neuer Standort“ verlangt zusätzlich den Kanton.
- Name und Kürzel ändern dürfen jetzt auch Regionalleiter in ihrem Ast, wie es die Matrix in
  Block 2 vorsieht. Bisher durften das erst Verkaufsleiter.

## Kantonsfeiertage (E72)

- Die Regeln für alle 26 Kantone liegen fest im System als Referenzdaten. Es gibt sie nur
  einmal für die ganze Plattform, nicht pro Unternehmen.
- Pro Feiertag: Bezeichnung, Regel und Kantone. Arten von Regeln:
  - festes Datum (z. B. 1.8. Bundesfeier)
  - abhängig von Ostern (Karfreitag, Ostermontag, Auffahrt, Pfingstmontag, Fronleichnam)
  - Sonderregeln (z. B. Eidgenössischer Bettag-Montag in der Waadt, Genfer Bettag, Näfelser
    Fahrt)
- Das System berechnet das Osterdatum für jedes Jahr selbst.
- Erfasst werden gesetzliche und verbreitete Feiertage. Die Liste ist ein Vorschlag, und eine
  Abweichung pflegt das Unternehmen pro Filiale (Hinweis aus Block 4: Gemeinden weichen teils
  ab).
- Eine Änderung der Liste macht der Entwickler mit einem Update. Eine Bearbeitungsseite für den
  Platform Admin gibt es in v1 nicht.

## Datenbank (neue Migration)

- **`locations` erweitert:** `street`, `postal_code`, `city`, `canton` (Pflicht, Prüfung gegen
  die 26 Kürzel), `lead_minutes`, `trail_minutes`.
- **`opening_hour_sets`:** Standort, gültig ab (eindeutig pro Standort).
  **`opening_hours`:** Satz, Wochentag 1–7, von, bis. Ein Wochentag ohne Zeile bedeutet
  geschlossen.
  - Ein Trigger prüft die Überschneidungen und sperrt alle Sätze ausser dem jüngsten (E74).
- **`location_exceptions`:** Standort, Datum von/bis, Art (geschlossen / Zeiten), Bezeichnung,
  Feiertag ja/nein. **`location_exception_hours`:** Zeitspannen einer Ausnahme.
  - Eine Ausschlussregel verhindert Überschneidungen pro Standort.
- **`holiday_rules`** (Referenzdaten der Plattform): Schlüssel, Bezeichnung, Regel, Kantone.
  - Alle angemeldeten Benutzer dürfen sie lesen, ändern darf sie niemand über die App.
- **Feiertagswahl:** als Ausnahme mit Verweis auf den Feiertag (`holiday_key`) und der Art
  „abweichende Zeiten“ oder „reguläre Zeiten“. Gespeichert wird nur, was vom Standard
  „geschlossen“ abweicht (E75). *Beim Bau vereinfacht: statt einer eigenen Tabelle
  `location_holiday_choices`, so gibt es für Ausnahmen und Feiertage nur eine Logik.*
- **Funktionen:**
  - `app.easter(year)`, `public.canton_holidays(canton, year)`
  - `public.location_days(location, from, to)` liefert pro Tag den Status (offen / geschlossen),
    die Zeitspannen, die Quelle (regulär / Feiertag / Ausnahme) und die Bezeichnung.
  - Vorrang: Ausnahme vor Feiertagswahl vor Feiertag vor regulären Zeiten.
  - Höchstens 400 Tage pro Abfrage.
- **Rechte:**
  - Neu `location.view` für die vier Führungsrollen (Modul Standorte). Shop-Mitarbeiter lesen
    ihre Filiale über die bestehende Sichtbarkeit am eigenen Standort, ohne das Modul.
  - Neu `location.edit` (Stammdaten, Zeiten, Ausnahmen, Feiertage) für Company Admin,
    Verkaufsleiter und Regionalleiter.
  - `location.manage` (Anlegen, Verschieben, Deaktivieren) bleibt unverändert.
- RLS auf allen neuen Tabellen. Schreiben nur über geprüfte Funktionen, mit Audit-Eintrag. Die
  Support-Freigabe bleibt rein lesend.

## Demo-Daten (Muster Retail AG)

- Alle 15 Filialen erhalten Kanton und eine erfundene Adresse.
- Öffnungszeiten:
  - Standard: Mo–Fr 09:00–19:00, Sa 09:00–17:00.
  - Bahnhof-Filialen (Zürich, Bern) zusätzlich So 10:00–18:00.
  - Frauenfeld mit Mittagspause (09:00–12:00 und 13:30–18:30), Mittwochnachmittag geschlossen.
  - Luzern Schwanenplatz mit Winterzeiten ab 1.11.2026 (eine Historie).
- Ausnahmen: Inventur in Zürich Oerlikon, Sonntagsverkauf im Dezember in Bern Westside.
- Feiertagswahl: Zürich Bahnhofstrasse ist am Stephanstag mit verkürzten Zeiten geöffnet.

## Neue Entscheidungen (nach Freigabe ins Entscheidungslog)

- **E71 Feiertage automatisch wirksam:** Die Feiertage des Kantons gelten ohne Bestätigung als
  geschlossen. Pro Filiale kann man sie öffnen oder ausschalten. Verworfen: Wirkung erst nach
  Bestätigung. Das präzisiert „bestätigen“ aus Block 4.
- **E72 Feiertagsregeln fest im System:** Die Regeln für die 26 Kantone pflegt der Entwickler,
  Änderungen kommen per Update. Verworfen: Bearbeitungsseite für den Platform Admin in v1.
- **E73 Eigenes Modul Standorte:** Stammdaten, Öffnungszeiten, Ausnahmen und Feiertage werden im
  Modul Standorte gepflegt. Anlegen, Verschieben und Deaktivieren bleiben in der Organisation.
  Verworfen: alles in der Organisation.
- **E74 Öffnungszeiten nur fortschreiben:** Neue Zeiten sind ein neuer Satz ab Datum. Nur der
  jüngste Satz ist korrigierbar, wie bei der Anstellung (E68). Verworfen: alle künftigen Sätze
  änderbar.
- **E75 Feiertage werden berechnet, nicht kopiert:** Die Feiertage einer Filiale entstehen bei
  jeder Abfrage aus den Kantonsregeln. Gespeichert werden nur die Abweichungen pro Filiale. So
  braucht es keinen Jahreswechsel-Job, und eine korrigierte Regel wirkt sofort überall. Das
  präzisiert „technisch als Ausnahme gespeichert“ aus Block 4: Für die Planung gibt es trotzdem
  nur eine Logik (`location_days`).

## Tests

- **pgTAP (RLS), pro Rolle mit Gegenproben:**
  - Regionalleiter: pflegt Stammdaten, Zeiten, Ausnahmen und Feiertage im Ast, ausserhalb nicht.
  - Shopleiter: sieht seine Filialen samt Zeiten und ändert nichts.
  - Shop-Mitarbeiter: sieht nur die eigene Filiale.
  - Öffnungszeiten: Überschneidungen werden abgelehnt, ältere Sätze sind gesperrt.
  - Ausnahmen: Überschneidungen werden abgelehnt, ebenso „bis“ vor „von“ und Zeiträume über
    einem Jahr.
  - `location_days`: Vorrang der Quellen, Feiertage (Ostern in mehreren Jahren, Kantone mit und
    ohne Karfreitag), Wechsel des Satzes an seinem Gültigkeitsdatum.
  - Mandantentrennung. Support: nur lesend.
- **Vitest:** Prüfung der Zeitspannen, Wochenübersicht und Textdarstellung („Mo–Fr 09:00–19:00“),
  Osterdatum (gleiche Werte wie in der Datenbank).
- **Playwright:**
  1. Der Regionalleiter ändert die Stammdaten einer Filiale und erfasst neue Öffnungszeiten ab
     einem Datum. Der ältere Satz ist danach gesperrt.
  2. Er erfasst eine Ausnahme „Inventur“, und die Vorschau zeigt den Tag als geschlossen.
  3. Er öffnet einen Feiertag mit abweichenden Zeiten, und die Vorschau bzw. die Liste zeigt sie.
  4. Der Shopleiter sieht seine Filiale nur lesend.
  5. Ein Shop-Mitarbeiter sieht unter „Mein Profil“ seine Filiale mit den Zeiten.
  6. Der Verkaufsleiter legt in der Organisation einen Standort mit Kanton an.
- Alle Tests aus Etappe 0 bis 3 bleiben grün.

## Abnahme durch dich

1. Als Regionalleiter Ost die Standortliste ansehen und eine Filiale öffnen.
2. Öffnungszeiten ab einem späteren Datum ändern und die Historie ansehen.
3. Eine Ausnahme erfassen und in der 14-Tage-Vorschau prüfen.
4. Die Feiertage des Kantons ansehen und einen davon mit abweichenden Zeiten öffnen.
5. Als Shopleiter die eigene Filiale lesend ansehen, als Shop-Mitarbeiterin „Mein Profil“.
6. Alle automatischen Tests sind grün.
