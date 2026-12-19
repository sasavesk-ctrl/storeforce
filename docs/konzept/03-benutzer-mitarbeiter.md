# Block 3 – Benutzer- & Mitarbeiterkonzept

Status: **freigegeben** (2026-12-19)
Zugehörige Entscheidungen: E16–E23 in [../entscheidungen.md](../entscheidungen.md)

## Zwei Objekte: Mitarbeiter und Benutzerkonto

| | Mitarbeiter | Benutzerkonto |
|---|---|---|
| Zweck | wird eingeplant | meldet sich an |
| Inhalt | Stammdaten, Pensum, Verankerung (Standort/Pool) | E-Mail, Passwort, Status, Rollenzuweisungen |
| Pflicht? | für jeden, der Schichten bekommt | nur für Personen mit Login |

- Die beiden Objekte sind **verknüpfbar (1:1)**.
- **Mitarbeiter ohne Konto:** wird eingeplant, sieht den Plan aber nicht online
  (z. B. Aushilfe ohne E-Mail).
- **Konto ohne Mitarbeiter:** hat ein Login, taucht aber nicht im Plan auf (z. B. Company Admin IT).
- Ein Konto gehört in v1 zu **genau einem Unternehmen**. Das Datenmodell trennt Konto und
  Mandantenzugehörigkeit trotzdem, damit mehrere Unternehmen pro Konto später möglich sind.

## Mitarbeiter-Stammdaten (v1)

- Vorname, Nachname
- Personalnummer (optional, eindeutig pro Unternehmen)
- Kontakt: E-Mail, Telefon (optional)
- Eintrittsdatum (Pflicht), Austrittsdatum (optional)
- Verankerung: Hauptstandort **oder** Pool an einer Organisationseinheit (E7)
- Anstellung (mit Gültigkeit ab Datum, Historie bleibt):
  - **Festanstellung:** Pensum in % der Sollarbeitszeit des Unternehmens
    (z. B. 100 % = 42 h/Woche, einstellbar pro Mandant)
  - **Stundenlohn:** kein festes Pensum, optional Min./Max. Stunden pro Monat
- Status: aktiv / deaktiviert

Später: Qualifikationen, Verfügbarkeiten und Wunschzeiten, Ferienanspruch.

## Login & Zugang

- Das Login erfolgt mit **E-Mail + Passwort**, private E-Mail-Adressen sind erlaubt.
- **Standard für neue Konten: temporäres Passwort.**
  - Die Führungskraft erzeugt es und gibt es persönlich weiter. Es wird nur einmal angezeigt
    und nie im Klartext gespeichert.
  - Es läuft nach 7 Tagen ab, wenn es nicht benutzt wird.
  - Beim ersten Login muss der Benutzer ein eigenes Passwort setzen. Bis dahin ist nur die Seite
    „Passwort ändern“ erreichbar, und das wird auch serverseitig erzwungen.
- **Alternative:** Einladungslink per E-Mail, mit dem der Benutzer sein Passwort selbst setzt.
- **Passwort vergessen:** Der Benutzer setzt es selbst per E-Mail zurück, oder eine Führungskraft
  (Regionaler Verkaufsleiter und höher, im eigenen Ast) erzeugt ein neues temporäres Passwort.
  Das wird protokolliert.
- Passwortregeln: mindestens 10 Zeichen, Prüfung gegen bekannte, geleakte Passwörter
  (Supabase-Funktion).
- Später möglich: Zwei-Faktor-Anmeldung (Pflicht für Admins empfohlen).

## Deaktivierung & Austritt

- **Konto deaktivieren:** Der Login ist sofort gesperrt, und laufende Sitzungen werden beendet.
  Rollenzuweisungen und Historie bleiben erhalten.
- **Mitarbeiter deaktivieren oder austreten lassen:** Er ist ab dem Datum nicht mehr einplanbar.
  - Zukünftige Schichten bleiben bestehen, werden aber **„unbesetzt“**, und der zuständige
    Planer sieht eine Warnung.
  - Vergangene Schichten bleiben unverändert (Historie, spätere Salden).
- Mitarbeiter werden nicht gelöscht, nur deaktiviert. Ein endgültiges Löschen oder
  Anonymisieren nach Ablauf der Aufbewahrungsfrist (Datenschutz) kommt später als eigene
  Admin-Funktion.
- Eine Reaktivierung ist möglich.

## Wer darf was (Bezug zu Block 2)

- Mitarbeiter und Konten anlegen, bearbeiten, (de)aktivieren und Passwort-Resets auslösen dürfen
  Regionale Verkaufsleiter und höher, jeweils im eigenen Ast.
- Jeder Benutzer kann sein eigenes Passwort ändern und seine eigenen Stammdaten einsehen.

## Technische Umsetzung (vorläufig)

- `employees` (Mitarbeiter) und `profiles`/`memberships` (Konto ↔ Mandant), verknüpft über
  `employees.user_id`.
- `employment_terms` (Anstellungsart, Pensum, gültig ab/bis) für die Historie.
- Benutzer werden ausschliesslich serverseitig angelegt (Supabase Admin API über
  geschützte Server-Funktion), nie direkt aus dem Browser.
- Flag `must_change_password` in den App-Metadaten, geprüft in der Middleware und in RLS.
- Deaktivierung über `banned_until` in Supabase Auth plus Status in `memberships`.
