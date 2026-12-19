# Etappe 1 – Mandanten & Plattform (Detailplan)

Status: **abgenommen (19.12.2026)**
Konzeptbezug: Blöcke 1, 2, 3, 5 · Entscheidungen E5, E6, E14, E18, E48, neu E55–E59

## Ziel

Am Ende von Etappe 1 kann der Platform Admin Unternehmen anlegen, sperren und wieder
freischalten und für jedes neue Unternehmen den ersten Company Admin mit temporärem Passwort
einrichten. Der Company Admin meldet sich an, setzt sein eigenes Passwort, pflegt Firmenname und
Logo und kann dem Platform Admin eine zeitlich begrenzte Support-Freigabe erteilen. Während einer
Freigabe sieht der Platform Admin die Daten des Unternehmens nur lesend, ein deutliches Banner
zeigt den Support-Zugriff, und jeder Zugriff wird protokolliert.

## Umfang

**1. Plattformbereich: Mandanten**
- **Mandantenübersicht** (`/plattform`): Tabelle mit Name, Status, Anzahl aktiver Benutzer,
  E-Mail des ersten Company Admins, Datum der Erstellung und Freigabe-Status („Support-Freigabe
  bis …“ oder leer). Suche nach Name, Filter nach Status.
- **Unternehmen anlegen** (Dialog): Firmenname plus Vor- und Nachname und E-Mail des ersten
  Company Admins. Danach wird das temporäre Passwort **einmal** angezeigt (kopierbar, mit
  Hinweis „persönlich weitergeben“). Gespeichert wird es nie im Klartext.
- **Mandanten-Detail** (`/plattform/mandanten/[id]`): Stammdaten, Status, Company Admins (nur
  Name, E-Mail, Status, letzte Anmeldung) und Freigabe-Verlauf.
- **Umbenennen, sperren, freischalten.** Sperren verlangt eine Bestätigung. Ein gesperrtes
  Unternehmen verliert sofort jeden Zugriff, die Daten bleiben erhalten. Löschen gibt es nicht.
- **Neues temporäres Passwort für den ersten Company Admin**, aber nur solange er sich noch nie
  angemeldet hat (Onboarding-Hilfe, siehe E58).

**2. Erster Login mit temporärem Passwort** (vorgezogen aus Etappe 3, dort wiederverwendet)
- Das Passwort wird zufällig erzeugt (gut lesbar, 14 Zeichen) und läuft nach 7 Tagen ab (E18).
- Beim ersten Login führt jeder Weg nur zur Seite „Eigenes Passwort festlegen“. Das wird
  serverseitig erzwungen: Bis zur Änderung liefert die Datenbank (RLS) keine Mandantendaten.
- Ein abgelaufenes temporäres Passwort wird beim Login abgelehnt, mit dem Hinweis, ein neues
  anzufordern.

**3. Administration (Company Admin)**
- **Unternehmen:** Firmenname ändern und Logo hochladen bzw. entfernen. Das Logo erscheint in
  der Seitenleiste anstelle des Firmennamens (E48).
  - Erlaubt sind PNG, JPG und WebP bis 1 MB. SVG ist ausgeschlossen, weil SVG-Dateien Skripte
    enthalten können.
  - Ablage im Supabase-Speicher in einem privaten Bereich pro Unternehmen.
- **Support-Freigabe:**
  - Erteilen mit Dauer 1 Stunde, 1 Tag oder 7 Tage (E56) und einem optionalen Grund
    (z. B. Ticket-Nummer).
  - Eine laufende Freigabe ist sichtbar („aktiv bis …“) und lässt sich jederzeit widerrufen.
  - Verlauf: wer hat wann freigegeben oder widerrufen, und wann hat der Platform Admin
    tatsächlich zugegriffen.
- Die übrigen Teile (Rollenbezeichnungen, Sollarbeitszeit, Audit-Log ansehen) bleiben
  Platzhalter. Protokolliert wird trotzdem bereits alles.

**4. Support-Zugriff (Platform Admin)**
- Bei einem Unternehmen mit aktiver Freigabe erscheint im Mandanten-Detail die Schaltfläche
  „Support-Zugriff starten“.
- Danach sieht der Platform Admin die Mandanten-App dieses Unternehmens **nur lesend** (E55):
  - Ein farbiges Banner oben zeigt „Support-Zugriff auf <Unternehmen> · nur lesen · bis …“ mit
    der Schaltfläche „Beenden“.
  - Schaltflächen zum Ändern sind ausgeblendet. Unabhängig davon verweigert die Datenbank jede
    Änderung.
- Start und Ende jeder Support-Sitzung landen im Audit-Log. Läuft die Freigabe ab oder wird sie
  widerrufen, endet der Zugriff sofort.

## Datenbank (zweite Migration)

- `role_assignments` (E57): Zuweisung von Benutzer, Rolle und Unternehmen mit Gültigkeit und
  Soft-Delete. Vorerst gibt es nur die Rolle `company_admin` für das ganze Unternehmen. In
  Etappe 2 kommen der Organisationsknoten und die übrigen Rollen dazu.
- `support_grants`: Unternehmen, erteilt von, gültig von/bis, Grund, widerrufen am/von.
- `support_sessions`: Freigabe, Platform Admin, Start, Ende.
- `companies.logo_path` existiert bereits. Neu ist der Speicherbereich `company-logos`. Lesen
  dürfen eigene Benutzer und der Support mit Freigabe, schreiben nur der Company Admin.
- Hilfsfunktionen:
  - `app.is_company_admin()`
  - `app.has_support_access(company_id)`: Platform Admin mit aktiver Freigabe **und** laufender
    Sitzung.
  - `app.can_read_company(company_id)`: eigener Mandant oder Support-Zugriff.
- `app.current_company_id()` liefert nichts, solange `must_change_password` gesetzt ist.
- RLS:
  - `companies`: Der Company Admin ändert nur Name und Logo seines Unternehmens. Status und
    Anlegen bleiben dem Server vorbehalten.
  - `profiles`: Der Company Admin sieht die Profile seines Unternehmens, der Support mit
    Freigabe ebenfalls.
  - Alle Freigabe-Tabellen sind nur lesbar. Geschrieben wird ausschliesslich über geprüfte
    Server-Funktionen.
- Unternehmen anlegen, sperren und Passwörter erzeugen laufen nur serverseitig über die Admin-API
  (Service-Key), jeweils mit vorheriger Prüfung „ist Platform Admin“.
- Regel „mindestens ein aktiver Company Admin“ (Block 2, Regel 4): Die Datenbank verhindert,
  dass der letzte entfernt wird.

## Bewusst nicht in Etappe 1

- **Platform Admin legt keine weiteren Company Admins an und setzt keine Passwörter von bereits
  aktiven Company Admins zurück (E58).** Sonst könnte er sich jederzeit selbst Zugang verschaffen
  und die Support-Freigabe umgehen. Weitere Company Admins legt der Company Admin selbst an
  (Etappe 3). Ein Notfallablauf („alle Admins weg“) kommt später als eigener, protokollierter
  Prozess.
- Kein Ändern von Daten während des Support-Zugriffs (E55).
- Keine E-Mail-Einladung für den ersten Company Admin. Der Einladungslink kommt mit Etappe 3.
- Audit-Log-Ansicht (später, die Daten werden bereits erfasst).

## Neue Entscheidungen (nach Freigabe ins Entscheidungslog)

- **E55 Support-Zugriff nur lesend:** Während einer Freigabe sieht der Platform Admin alles wie
  ein Company Admin, ändert aber nichts. Verworfen: lesen und ändern; Wahl pro Freigabe.
- **E56 Freigabedauer fest:** 1 Stunde, 1 Tag oder 7 Tage, jederzeit widerrufbar. Verworfen:
  freies Enddatum bis 30 Tage.
- **E57 Rollen-Tabelle ab Etappe 1:** `role_assignments` entsteht jetzt mit der Rolle Company
  Admin und wird in Etappe 2 um Knoten und weitere Rollen erweitert. Verworfen: vorläufiges
  Merkmal im Profil.
- **E58 Platform Admin nur fürs Onboarding:** Er legt den ersten Company Admin an und kann dessen
  temporäres Passwort nur bis zur ersten Anmeldung erneuern. Danach hat er keinen Zugang ohne
  Freigabe.
- **E59 Logo ohne SVG:** PNG, JPG und WebP bis 1 MB, privater Speicher pro Unternehmen.

## Tests

- **pgTAP (RLS), mit Gegenproben:**
  - Company Admin ändert Name und Logo nur beim eigenen Unternehmen, nicht den Status.
  - Platform Admin ohne Freigabe sieht keine Profile, mit Freigabe und laufender Sitzung sieht er
    sie, kann aber nichts ändern.
  - Nach Ablauf oder Widerruf der Freigabe sieht er nichts mehr.
  - Bei gesetztem Änderungszwang liefert die Datenbank keine Mandantendaten.
  - Der letzte Company Admin lässt sich nicht entfernen.
  - Logos: kein Zugriff auf Logos eines fremden Unternehmens.
- **Vitest:** Passwortgenerator (Länge, Zeichen), Ablauf des temporären Passworts,
  Freigabedauer.
- **Playwright:**
  1. Platform Admin legt ein Unternehmen an, das temporäre Passwort wird angezeigt. Der neue
     Company Admin meldet sich an, muss das Passwort ändern und landet im Dashboard.
  2. Der Company Admin lädt ein Logo hoch, das in der Seitenleiste erscheint.
  3. Der Company Admin erteilt eine Freigabe. Der Platform Admin startet den Support-Zugriff,
     sieht das Banner und keine Ändern-Schaltflächen. Der Company Admin widerruft, und der Zugriff
     des Platform Admins endet.
  4. Der Platform Admin sperrt das Unternehmen, und der Company Admin kann sich nicht mehr
     anmelden. Nach dem Freischalten geht es wieder.
- Alle Tests aus Etappe 0 bleiben grün.

## Abnahme durch dich

1. Als Platform Admin ein neues Unternehmen anlegen und das temporäre Passwort notieren.
2. Mit dem neuen Company Admin anmelden und das eigene Passwort festlegen.
3. Firmenname ändern und Logo hochladen.
4. Support-Freigabe erteilen, als Platform Admin den Support-Zugriff starten (Banner, nur lesen),
   dann als Company Admin widerrufen.
5. Unternehmen sperren und wieder freischalten.
6. Alle automatischen Tests sind grün.

Danach folgen Commit, Pull Request mit grüner CI und Merge.
