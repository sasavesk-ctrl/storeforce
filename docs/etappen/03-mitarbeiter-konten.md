# Etappe 3 – Mitarbeiter & Konten (Detailplan)

Status: **abgenommen** (2026-12-20)
Konzeptbezug: Blöcke 2, 3, 5 · Entscheidungen E7, E15–E23, E58, E61, E64, neu E66–E70

## Ziel

Am Ende von Etappe 3 führt jedes Unternehmen seine Mitarbeiter in storeforce:
- Stammdaten, Verankerung an einer Filiale oder in einem Pool, Anstellung mit Pensum und
  Historie.
- Bei Bedarf ein Benutzerkonto, wahlweise mit temporärem Passwort oder per Einladungslink.

Regionalleiter und höher verwalten Personen in ihrem Ast. Shopleiter sehen die Mitarbeiter
ihrer Filialen nur lesend. Shop-Mitarbeiter sehen nur sich selbst.

Für Austritt, Deaktivierung und Passwort-Reset durch Führungskräfte gelten die Regeln aus
Block 3. Die Datenbank setzt sie durch, und Tests prüfen das pro Rolle.

## Umfang

**1. Personenliste** (Modul Mitarbeiter, `/mitarbeiter`)
- Eine gemeinsame Liste für Mitarbeiter und Konten ohne Mitarbeiter (E67).
- Spalten: Name, Personalnummer, Verankerung, Anstellung (z. B. „80 %“ oder „Stundenlohn“),
  Konto (kein Konto / eingeladen / temporäres Passwort / aktiv / gesperrt), Status.
- Filter:
  - Suche nach Name oder Personalnummer
  - Art: alle / Mitarbeiter / nur Konto
  - Status: aktiv / ausgetreten oder deaktiviert
- Der Bereichswähler oben schränkt die Liste auf den gewählten Ast oder die gewählte Filiale
  ein.
- Auf dem Handy erscheint die Liste als Karten.
- Die Schaltflächen „Mitarbeiter erfassen“ und „Konto ohne Mitarbeiter“ sieht nur, wer Personen
  verwalten darf.

**2. Mitarbeiter erfassen und bearbeiten** (`/mitarbeiter/neu`, `/mitarbeiter/[id]`)
- Stammdaten (E20):
  - Vorname, Nachname
  - Personalnummer (optional, eindeutig im Unternehmen)
  - E-Mail und Telefon (optional)
  - Eintrittsdatum (Pflicht), Austrittsdatum (optional, nicht vor dem Eintritt)
- Verankerung (E7): ein Hauptstandort **oder** ein Pool an einer Einheit. Zur Auswahl stehen
  nur Knoten im eigenen Ast.
- Anstellung (E19, E68):
  - Festanstellung: Pensum in % (1–100).
  - Stundenlohn: optional Mindest- und Höchststunden pro Monat.
  - Eine Änderung ist immer ein neuer Eintrag „gültig ab“. Die Detailseite zeigt die
    Historie.
  - Nur der jüngste Eintrag lässt sich korrigieren oder löschen, solange ein älterer übrig
    bleibt. Ältere Einträge sind gesperrt.
  - Beim Erfassen ist der erste Eintrag Pflicht und gilt ab dem Eintrittsdatum.
- Unter dem Pensum steht die Sollzeit pro Woche, z. B. „80 % = 33,6 h“. Sie ergibt sich aus der
  Sollarbeitszeit des Unternehmens.
- Deaktivieren und reaktivieren. Mitarbeiter werden nie gelöscht.
- Hinweis bei Deaktivierung oder Austritt: Künftige Schichten werden unbesetzt (E21). Das wird
  wirksam, sobald es in Etappe 5 Schichten gibt.

**3. Benutzerkonto** (Abschnitt „Konto“ auf der Detailseite)
- Konto für einen Mitarbeiter erstellen. Die E-Mail wird aus den Stammdaten vorgeschlagen.
- Zwei Wege:
  - **Temporäres Passwort** (Standard, E18): wird einmal angezeigt und läuft nach 7 Tagen ab.
    Den Ablauf aus Etappe 1 verwenden wir wieder.
  - **Einladungslink per E-Mail:** Der Benutzer setzt sein Passwort selbst. Lokal landet die
    E-Mail im Testpostfach Mailpit.
- **Konto ohne Mitarbeiter** (E67): Name, E-Mail und mindestens eine Rolle sind Pflicht. Ohne
  Rolle gehörte es zu keinem Ast und wäre für niemanden ausser dem Company Admin sichtbar.
- **Neues temporäres Passwort** durch Regionalleiter und höher, im eigenen Ast (E23). Der
  Vorgang wird protokolliert. Eine offene Einladung lässt sich erneut senden.
- **Konto sperren und entsperren:**
  - Beim Sperren ist der Login sofort blockiert, und laufende Sitzungen werden beendet.
  - Der letzte Company Admin bleibt geschützt.
- **Austritt und Login (E69):**
  - Ist das Austrittsdatum vorbei oder der Mitarbeiter deaktiviert, ist das verknüpfte Konto
    automatisch gesperrt.
  - Dafür braucht es keinen Zeitplan-Job. Die Prüfung steckt in der zentralen „Ist aktiv?“-
    Funktion, die Login, App und RLS ohnehin verwenden.
  - Bei einer Reaktivierung ist das Konto wieder frei.
- Eine E-Mail-Adresse kann nur ein Konto haben, über alle Unternehmen hinweg (E22).

**4. Rollen auf der Personenseite**
- Die Detailseite zeigt alle Zuweisungen der Person (Rolle + Knoten). Regionalleiter und höher
  vergeben und entziehen dort Rollen, nach den Regeln aus Etappe 2 (Rang, Ast, Knotenart).
- **Shop-Mitarbeiter automatisch (E66):**
  - Wer ein Konto hat und an einer Filiale verankert ist, erhält dort automatisch die Rolle
    Shop-Mitarbeiter.
  - Wechselt die Verankerung, wandert die Rolle mit. Endet sie, etwa durch einen Pool, eine
    Deaktivierung oder den Austritt, wird die Rolle beendet.
  - Die Rolle verschwindet aus der manuellen Vergabe. Pool-Mitarbeiter sehen „Meine Schichten“
    ohne Filialrolle.
- Die Zuständigen-Ansicht der Organisation aus Etappe 2 bleibt bestehen.

**5. Mein Profil** (`/profil`, für alle Benutzer)
- Eigene Stammdaten und die aktuelle Anstellung, nur lesend.
- Eigenes Passwort ändern, mit dem alten Passwort zur Bestätigung.
- Erreichbar über das Benutzermenü und mobil über die Tab-Leiste (Block 5).

**6. Administration**
- Neue Einstellung: **Sollarbeitszeit pro Woche** für 100 %, Standard 42 h (Block 3). Nur der
  Company Admin darf sie ändern.

**Nicht in dieser Etappe**
- Schichten, „unbesetzt“-Warnungen und Ausleihen: Etappe 5 und 6. Das Datenmodell ist dafür
  vorbereitet.
- Massenimport von Mitarbeitern (z. B. per CSV).
- Endgültiges Löschen oder Anonymisieren.
- Zwei-Faktor-Anmeldung: Etappe 8.

## Datenbank (neue Migration)

- `companies.weekly_hours` numeric, Standard 42, zwischen 1 und 60.
- `employees`:
  - Spalten: company_id, profile_id (optional, eindeutig), first_name, last_name,
    personnel_number, email, phone, entry_date, exit_date, location_id **oder** org_unit_id
    (genau eins), active.
  - Prüfungen: Austritt nicht vor dem Eintritt. Personalnummer eindeutig pro Unternehmen,
    ohne Rücksicht auf Gross- und Kleinschreibung.
  - Verankerung und Konto müssen zum selben Unternehmen gehören.
- `employment_terms`:
  - Spalten: employee_id, valid_from, kind (`salaried` / `hourly`), pensum_pct,
    min_hours_month, max_hours_month.
  - Eindeutig pro Mitarbeiter und Datum. Die Felder müssen zur Anstellungsart passen.
  - Ein Trigger sperrt alle Einträge ausser dem jüngsten (E68).
- `profiles` bekommt das Feld `invited_at`. Der angezeigte Kontostatus wird aus Status,
  temporärem Passwort, Einladung und Austritt abgeleitet.
- **Rechte:** neue Aktionen in `app.role_permissions`:
  - `employee.view`: alle vier Führungsrollen
  - `employee.manage` und `account.manage`: Company Admin, Verkaufsleiter, Regionalleiter
- **Sichtbarkeit (RLS):**
  - Mitarbeiter: sichtbar, wenn der Verankerungsknoten in einem Ast liegt, in dem man
    `employee.view` hat. Ausserdem sieht jeder sich selbst. Der Support mit Freigabe sieht nur
    lesend.
  - Konten ohne Mitarbeiter: sichtbar über die Knoten ihrer Rollen.
  - Anstellungen: gleiche Sichtbarkeit wie der Mitarbeiter, Shop-Mitarbeiter nur die eigenen.
- **Schreiben:** nur über geprüfte RPCs: `create_employee`, `update_employee`,
  `set_employee_active`, `add_employment_term`, `update_employment_term`,
  `delete_employment_term`, `set_weekly_hours`. Jede prüft `employee.manage` am alten **und**
  am neuen Knoten. Wer einen Mitarbeiter aus seinem Ast hinaus verschieben dürfte, verlöre
  sonst die Kontrolle.
- **Konten anlegen, sperren, Passwort erneuern:** über Server-Aktionen mit dem Service-Key,
  nach Rechteprüfung in der Datenbank (`svc_*`-Funktionen wie in Etappe 1). Gesperrte Konten
  bekommen zusätzlich `banned_until` in Supabase Auth, damit auch neue Tokens verweigert werden.
- **Automatische Rolle (E66):** Ein Trigger auf `employees` hält die Zuweisung Shop-Mitarbeiter
  synchron. `assign_role` lehnt `shop_employee` ab.
- **„Ist aktiv?“-Funktion:** Sie prüft zusätzlich das Austrittsdatum und den Status des
  verknüpften Mitarbeiters (E69).
- Audit-Log für alle neuen Abläufe, wie gehabt per Trigger.

## Demo-Daten (Muster Retail AG)

- Rund 80 Mitarbeiter, verteilt auf die 15 Filialen. Die Namen sind frei erfunden.
- Gemischte Anstellungen: Fest 40–100 % und Stundenlohn. Einige haben eine Historie, etwa
  „bis März 100 %, danach 80 %“.
- Ein Springer-Pool an Region Ost mit 4 Mitarbeitern und einer an Region West mit 2.
- Ein ausgetretener Mitarbeiter mit Konto, um den gesperrten Login zu zeigen.
- Bestehende Demo-Konten bekommen ihren Mitarbeiter-Datensatz:
  - Shopleiter: verankert an ZH-BHF
  - Mitarbeiter: an ZH-BHF, die Rolle kommt nun automatisch
- Admin und Verkaufsleiter bleiben Konten ohne Mitarbeiter, als Beispiel für „nur Konto“.
- Die lokale Datenbank wird dafür neu aufgesetzt. Deine Teständerungen aus Etappe 2 gehen
  dabei verloren.

## Neue Entscheidungen (nach Freigabe ins Entscheidungslog)

- **E66 Shop-Mitarbeiter-Rolle aus der Verankerung:** Sie wird automatisch vergeben, wandert bei
  einem Filialwechsel mit und endet mit Pool, Deaktivierung oder Austritt. Verworfen: die
  Vergabe von Hand.
- **E67 Eine Personenliste:** Konten ohne Mitarbeiter stehen im Modul Mitarbeiter, mit Filter.
  Sie brauchen mindestens eine Rolle. Verworfen: ein separater Bereich unter Administration.
- **E68 Anstellung nur fortschreiben:** Jede Änderung ist ein neuer Eintrag ab einem Datum. Nur
  der jüngste ist korrigierbar. Verworfen: alle Einträge änderbar.
- **E69 Login endet mit dem Austritt:** Austritt oder Deaktivierung sperren das verknüpfte Konto
  automatisch. Eine Reaktivierung gibt es wieder frei. Verworfen: das Konto separat sperren.
- **E70 Verschieben nur innerhalb der eigenen Rechte:** Wer einen Mitarbeiter neu verankert,
  braucht das Recht am alten und am neuen Knoten.

## Tests

- **pgTAP (RLS), pro Rolle mit Gegenproben:**
  - Regionalleiter: erfasst und ändert Mitarbeiter im Ast, aber nicht ausserhalb. Er verankert
    niemanden aus seinem Ast hinaus.
  - Shopleiter: sieht die Mitarbeiter seiner Filialen samt Pensum, ändert nichts und sieht keine
    fremden Filialen.
  - Shop-Mitarbeiter: sieht nur sich selbst und die eigene Anstellung.
  - Anstellung: Ältere Einträge sind gesperrt, der jüngste ist korrigierbar. Die Felder passen
    zur Anstellungsart.
  - Automatische Rolle: Sie entsteht beim Verknüpfen, wandert beim Filialwechsel mit und endet
    bei Pool, Deaktivierung und Austritt. Die manuelle Vergabe wird abgelehnt.
  - Nach Austritt oder Deaktivierung ist das Konto nicht mehr aktiv, und RLS liefert nichts mehr.
  - Personalnummer doppelt: abgelehnt. Mandantentrennung. Support: nur lesend.
- **Vitest:** Formularprüfung, Sollzeit-Berechnung, abgeleiteter Kontostatus, Anzeige der
  Historie.
- **Playwright:**
  1. Der Regionalleiter erfasst einen Mitarbeiter mit 80 %, erstellt ein Konto mit temporärem
     Passwort. Der neue Benutzer meldet sich an, setzt sein Passwort und landet in „Meine
     Schichten“ (Rolle automatisch).
  2. Einladung per E-Mail: Der Link aus Mailpit führt zum Passwort setzen.
  3. Eine Pensumänderung ab einem Datum erscheint in der Historie. Der ältere Eintrag ist nicht
     bearbeitbar.
  4. Der Mitarbeiter tritt aus, und sein Login wird abgelehnt.
  5. Die Führungskraft erneuert das Passwort, und das alte funktioniert nicht mehr.
  6. Der Shopleiter sieht die Liste nur lesend, ohne die Schaltflächen zum Erfassen.
  7. Mein Profil: Das eigene Passwort lässt sich ändern.
- Alle Tests aus Etappe 0 bis 2 bleiben grün. Die Tests, die heute Shop-Mitarbeiter von Hand
  vergeben, werden angepasst.

## Abnahme durch dich

1. Als Regionalleiter Ost einen Mitarbeiter erfassen, ein Konto mit temporärem Passwort
   erstellen und sich damit anmelden.
2. Ein Pensum ab einem späteren Datum ändern und die Historie ansehen.
3. Einen Mitarbeiter austreten lassen und prüfen, dass sein Login gesperrt ist.
4. Als Shopleiter die eigenen Mitarbeiter lesend ansehen.
5. Als Company Admin die Sollarbeitszeit ändern und die neue Sollzeit beim Pensum sehen.
6. Alle automatischen Tests sind grün.
