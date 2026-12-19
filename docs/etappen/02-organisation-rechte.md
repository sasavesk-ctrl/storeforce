# Etappe 2 – Organisation & Rechte (Detailplan)

Status: **abgenommen** (2026-12-19)
Konzeptbezug: Blöcke 1, 2, 5 · Entscheidungen E1, E2, E9–E15, E57, neu E60–E65

## Ziel

Am Ende von Etappe 2 bildet jedes Unternehmen seine Organisation als Baum ab: Einheiten mit
frei benannten Ebenentypen (z. B. Region, Team) und schlanke Standorte darunter. Rollen werden
als **Rolle + Knoten** vergeben und gelten im ganzen Ast darunter. Was jemand sieht und darf,
setzt die Datenbank durch, und für jede Rolle gibt es Tests mit Gegenproben. Mit Demo-Konten
für jede Rolle lässt sich ausprobieren, wie storeforce für Verkaufsleiter, Regionalleiter und
Shopleiter aussieht.

## Umfang

**1. Organisationsbaum** (Modul Organisation)
- Baumansicht links, Details des gewählten Knotens rechts. Auf dem Handy stehen beide
  untereinander.
- Die Wurzel ist das Unternehmen selbst. Darunter lassen sich Einheiten beliebig tief
  verschachteln (E1).
- **Einheit anlegen und umbenennen**, mit Ebenentyp (optional).
- **Verschieben** über den Dialog „Verschieben nach …“ (E62):
  - Er zeigt vorher die Folgen, z. B. „3 Standorte und 2 Zuständigkeiten wandern mit“.
  - Ziele im eigenen Ast oder darunter sind ausgeschlossen, Kreise sind damit unmöglich.
- **Deaktivieren** geht nur, wenn darunter nichts Aktives mehr hängt (E63). storeforce zeigt
  sonst an, was noch verschoben oder deaktiviert werden muss. Reaktivieren ist möglich, und
  inaktive Knoten lassen sich ein- und ausblenden.

**2. Schlanke Standorte** (E60, Ausbau in Etappe 4)
- Name, Kürzel (eindeutig pro Unternehmen, z. B. „ZH-BHF“), zugehörige Einheit, aktiv/inaktiv.
- Standorte hängen an einer Einheit auf beliebiger Ebene (E2). Man kann sie anlegen,
  umbenennen, verschieben und deaktivieren.
- Adresse, Kanton, Öffnungszeiten und Feiertage folgen in Etappe 4.

**3. Zuständige am Knoten** (E61)
- Jeder Knoten zeigt seine Zuständigen: direkt zugewiesene und solche, die „von oben“ gelten
  (z. B. der Regionalleiter bei einer Filiale seiner Region).
- **Rolle vergeben** an ein bestehendes Konto des Unternehmens, **Rolle entziehen**. Dabei
  gelten diese Regeln, geprüft in der Datenbank:
  - Vergeben wird nur unterhalb der eigenen Rolle (der Company Admin darf alle Rollen) und nur
    im eigenen Ast (Block 2, Regel 1).
  - Jede Rolle hängt an der passenden Art von Knoten (E64):

    | Rolle | Knoten |
    |---|---|
    | Company Admin | Wurzel |
    | Verkaufsleiter | Wurzel oder Einheit |
    | Regionaler Verkaufsleiter | Einheit |
    | Shopleiter | Standort |
    | Shop-Mitarbeiter | Standort |
  - Der letzte Company Admin bleibt geschützt (aus Etappe 1).
- Konten neu anlegen kommt in Etappe 3. Die Rolle Shop-Mitarbeiter ergibt sich dann
  automatisch aus der Verankerung des Mitarbeiters. In Etappe 2 lässt sie sich zum Testen
  noch von Hand vergeben.

**4. Rechte in der App**
- Die Navigation zeigt nur Module, die jemand nutzen darf. Ein Shop-Mitarbeiter sieht z. B.
  weder Organisation noch Administration.
- Was die Organisation zeigt, hängt an der Rolle (Berechtigungsmatrix Block 2):

  | Rolle | Organisation |
  |---|---|
  | Company Admin | alles bearbeiten |
  | Verkaufsleiter | den eigenen Ast bearbeiten (Einheiten und Standorte) |
  | Regionaler Verkaufsleiter | den eigenen Ast lesen, Zuständige bis Shopleiter vergeben |
  | Shopleiter | nur den eigenen Pfad lesen (eigene Filiale und die Einheiten darüber) |
- Schaltflächen, die jemand nicht nutzen darf, sind ausgeblendet. Unabhängig davon verweigert
  die Datenbank die Änderung.

**5. Bereichswähler** (oben, Block 5)
- Wer mehrere Zuständigkeiten hat, wählt seinen Bereich: z. B. „Region Ost“ oder
  „Filiale Bahnhofstrasse“.
- Die Wahl bleibt beim nächsten Login erhalten (gespeichert im Profil). Wer nur einen Bereich
  hat, sieht nur dessen Namen.
- In Etappe 2 bestimmt die Wahl, welcher Ast in der Organisation geöffnet ist. Ab Etappe 3 und 5
  filtert sie auch Mitarbeiter und Planung.

**6. Administration (Company Admin)**
- **Ebenentypen:** anlegen, umbenennen, Reihenfolge ändern, deaktivieren.
- **Rollenbezeichnungen:** eigene Namen für die fünf Mandantenrollen, z. B. „Filialleiter“ statt
  „Shopleiter“ (E9). Sie erscheinen überall in der App.

## Datenbank (dritte Migration)

- `org_units`: Unternehmen, übergeordnete Einheit, Ebenentyp, Name, aktiv und vorberechneter
  Pfad (`ltree`).
  - Pro Unternehmen gibt es genau eine **Wurzel-Einheit**, die beim Anlegen des Unternehmens
    automatisch entsteht und für bestehende Unternehmen nachgetragen wird (E65).
  - Ein Trigger hält die Pfade aktuell, auch beim Verschieben ganzer Äste, und verhindert Kreise.
- `level_types` (Ebenentypen pro Unternehmen, mit Reihenfolge).
- `locations` (schlank): Unternehmen, Einheit, Name, Kürzel, aktiv.
- `role_assignments` wird erweitert:
  - neu sind die vier weiteren Rollen sowie `org_unit_id` und `location_id` (genau eines davon);
  - bestehende Company-Admin-Zuweisungen werden der Wurzel zugeordnet.
- `role_labels` (eigene Bezeichnungen pro Unternehmen und Rolle).
- `profiles.scope_unit_id` / `scope_location_id` für den gewählten Bereich.
- **Rechte:**
  - Die Tabelle `app.role_permissions` legt fest, welche Rolle welche Aktion darf
    (z. B. `org.manage`, `location.manage`, `roles.assign`), und ist damit später erweiterbar
    (E9).
  - Die Hilfsfunktion `app.can(aktion, knoten)` prüft, ob eine aktive Zuweisung am Knoten oder
    darüber diese Aktion erlaubt. Dafür reicht ein Pfadvergleich über einen Index (`ltree`).
  - Für die Zielgrösse (bis 50 Filialen) ist das schnell genug. Eine zusätzliche
    Zwischenspeicherung bauen wir erst, wenn der Lasttest in Etappe 8 sie verlangt.
- RLS auf allen neuen Tabellen:
  - Lesen: im eigenen Ast; der Shopleiter zusätzlich den Pfad nach oben; der Support mit
    Freigabe.
  - Schreiben nur über geprüfte Datenbankfunktionen (anlegen, verschieben, deaktivieren, Rolle
    vergeben/entziehen), jeweils mit `app.can(…)`.

## Demo-Daten (Muster Retail AG, neu aufgesetzt)

- **Organisation:**

  | Region | Team | Standorte direkt an der Region |
  |---|---|---|
  | Ost | Zürich, Ostschweiz | Winterthur |
  | Mitte | Bern, Zentralschweiz | – |
  | West | Romandie | – |

  Darunter hängen rund 15 Standorte in verschiedenen Kantonen. Die Ebenentypen sind „Region“
  und „Team“.
- **Demo-Konten pro Rolle:**
  - Verkaufsleiter (ganzes Unternehmen)
  - Regionaler Verkaufsleiter Ost
  - Shopleiter mit zwei Filialen, damit der Bereichswähler etwas zu zeigen hat
  - Shop-Mitarbeiter
- Die Passwörter stehen wie bisher nur in `supabase/README.md`.
- **Wichtig für dich:** Damit die neuen Demo-Daten erscheinen, setze ich die lokale Datenbank
  zurück. Deine lokalen Testeinträge, etwa „Mobilezone AG“ und die Test-Mandanten, verschwinden
  dabei.

## Neue Entscheidungen (nach Freigabe ins Entscheidungslog)

- **E60 Schlanke Standorte ab Etappe 2:** Name, Kürzel, Einheit, aktiv. Der Ausbau folgt in
  Etappe 4.
- **E61 Zuständige am Knoten ab Etappe 2:** Rollen werden an Einheit oder Standort vergeben,
  an bestehende Konten. „Konto anlegen mit Rolle“ folgt in Etappe 3.
- **E62 Verschieben per Dialog** mit Vorschau der Folgen. Verworfen: Ziehen und Ablegen.
- **E63 Deaktivieren nur ohne Aktives darunter.** Verworfen: alles darunter mitdeaktivieren.
- **E64 Jede Rolle hängt an der passenden Knotenart** (siehe Tabelle oben).
- **E65 Wurzel-Einheit pro Unternehmen:** Damit ist jeder Knoten eine Einheit oder ein Standort,
  und die Rechteprüfung bleibt einheitlich.

## Tests

- **pgTAP (RLS), pro Rolle mit Gegenproben:**
  - Verkaufsleiter: legt Einheiten im Ast an und verschiebt sie, aber nicht ausserhalb.
  - Regionalleiter: liest den Ast, ändert ihn nicht, vergibt Shopleiter, aber keine
    Verkaufsleiter.
  - Shopleiter: sieht nur den eigenen Pfad, vergibt keine Rollen.
  - Shop-Mitarbeiter: sieht keine Organisation.
  - Niemand vergibt eine gleich hohe oder höhere Rolle (ausser Company Admin) oder eine Rolle
    ausserhalb des eigenen Asts.
  - Verschieben aktualisiert die Pfade des ganzen Asts. Ein Kreis wird abgelehnt.
  - Deaktivieren mit aktivem Inhalt wird abgelehnt.
  - Ebenentypen und Rollenbezeichnungen ändert nur der Company Admin.
  - Mandantentrennung: kein Zugriff auf Einheiten und Standorte eines fremden Unternehmens.
  - Support mit Freigabe: liest alles, ändert nichts.
- **Vitest:** Baum aus der flachen Liste bauen, Regeln „welche Rolle darf welche vergeben“ und
  „welche Rolle an welchem Knoten“.
- **Playwright:**
  1. Der Verkaufsleiter legt eine Einheit und einen Standort an und verschiebt den Standort. Die
     Vorschau zeigt die Folgen.
  2. Eine Einheit mit aktivem Standort lässt sich nicht deaktivieren.
  3. Der Regionalleiter sieht seinen Ast nur lesend und vergibt einem Konto die Rolle Shopleiter.
  4. Der Shopleiter wechselt über den Bereichswähler die Filiale, und die Wahl bleibt nach erneutem
     Login erhalten.
  5. Der Company Admin benennt „Shopleiter“ in „Filialleiter“ um, und die neue Bezeichnung
     erscheint bei den Zuständigen.
  6. Der Shop-Mitarbeiter sieht die Module Organisation und Administration nicht.
- Alle Tests aus Etappe 0 und 1 bleiben grün.

## Abnahme durch dich

1. Als Verkaufsleiter den Baum ansehen, eine Einheit anlegen und einen Standort dorthin
   verschieben.
2. Als Regionalleiter Ost: nur lesend, und einem Konto die Rolle Shopleiter geben.
3. Als Shopleiter den Bereich zwischen den beiden Filialen wechseln.
4. Als Company Admin einen Ebenentyp und eine Rollenbezeichnung ändern.
5. Als Shop-Mitarbeiter: Organisation und Administration sind nicht sichtbar.
6. Alle automatischen Tests sind grün.
