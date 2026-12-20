# Entscheidungslog storeforce

Jede grundlegende Produkt- oder Architekturentscheidung wird hier festgehalten.
Format: Nummer, Datum, Entscheidung, Begründung, verworfene Alternativen.

---

### E1 – Flexibler Organisationsbaum
**Datum:** 2026-12-19 · **Block:** 1
**Entscheidung:** Jedes Unternehmen baut seinen eigenen Organisationsbaum mit beliebig vielen
Ebenen und frei benennbaren Ebenentypen.
**Begründung:** Kunden sind unterschiedlich organisiert, eine feste Struktur wird schnell zu eng.
**Verworfen:** feste Struktur Region > Team > Subteam; feste Ebenen, die sich weglassen lassen.

### E2 – Standorte an jeder Ebene
**Datum:** 2026-12-19 · **Block:** 1
**Entscheidung:** Verkaufsstandorte können an jeder Organisationseinheit hängen.
**Begründung:** Einzelfilialen brauchen keine künstlichen Zwischenebenen.
**Verworfen:** Standorte nur an der untersten Ebene.

### E3 – Zielkunden mittelgross
**Datum:** 2026-12-19 · **Block:** 1
**Entscheidung:** Fokus auf Unternehmen mit 10–50 Filialen. Kleine Unternehmen funktionieren
mit, grosse werden architektonisch nicht ausgeschlossen.
**Begründung:** Diese Grösse ist der Kernmarkt. Das hält v1 schlank, ohne den Ausbau zu verbauen.

### E4 – Markt Schweiz
**Datum:** 2026-12-19 · **Block:** 1
**Entscheidung:** storeforce richtet sich zuerst an den Schweizer Markt: Daten in CH/EU,
Schweizer Arbeitsgesetz, kantonale Feiertage, Zeitzone Europe/Zurich.
**Verworfen:** DACH ab Start (unterschiedliche Arbeitsrechte und Feiertage).

### E5 – Onboarding durch den Platform Admin
**Datum:** 2026-12-19 · **Block:** 1
**Entscheidung:** Der Platform Admin legt Unternehmen und deren ersten Company Admin an. In v1
gibt es keine Selbstregistrierung und keine Zahlungslogik.
**Begründung:** Passt zum B2B-Vertrieb und hält v1 klein. Eine Selbstregistrierung kann später
ergänzt werden.

### E6 – Plattformzugriff nur mit Freigabe
**Datum:** 2026-12-19 · **Block:** 1
**Entscheidung:** Der Platform Admin sieht nur Verwaltungsdaten. Kundendaten sieht er nur nach
zeitlich begrenzter Freigabe durch einen Company Admin, jeder Zugriff wird protokolliert.
**Begründung:** Datenschutz (nDSG) und Vertrauen der Kunden, ohne den Support unmöglich zu machen.
**Verworfen:** voller Zugriff; gar kein Zugriff.

### E7 – Verankerung der Mitarbeiter: Standort oder Pool
**Datum:** 2026-12-19 · **Block:** 1
**Entscheidung:** Ein Mitarbeiter gehört zu einem Hauptstandort oder zu einem Pool an einer
Organisationseinheit. Einsätze an anderen Standorten ändern die Verankerung nicht.
**Begründung:** Springer und Aushilfen sind im Detailhandel üblich.
**Verworfen:** immer genau ein Standort.

### E8 – Sprache Deutsch, vorbereitet für Mehrsprachigkeit
**Datum:** 2026-12-19 · **Block:** 1
**Entscheidung:** v1 gibt es nur auf Deutsch. Alle Texte liegen von Anfang an in
Übersetzungsdateien.
**Begründung:** Geringer Aufwand jetzt, FR/IT lassen sich später ohne Umbau ergänzen.
**Verworfen:** DE/FR/IT ab Start.

### E9 – Feste Rollen, Bezeichnungen anpassbar
**Datum:** 2026-12-19 · **Block:** 2
**Entscheidung:** Die sechs Rollen haben in v1 fest definierte Rechte. Unternehmen dürfen nur
ihre Bezeichnungen ändern.
**Begründung:** Einfach, sicher und gut testbar. Der Unterbau (Rolle → Aktionen) lässt frei
definierbare Rollen später zu.
**Verworfen:** frei definierbare Rollen ab v1.

### E10 – Verkaufsleiter = Struktur, Regionaler Verkaufsleiter = Betrieb
**Datum:** 2026-12-19 · **Block:** 2
**Entscheidung:** Der Verkaufsleiter darf im Ast Einheiten und Standorte anlegen und verschieben.
Der Regionale Verkaufsleiter darf die Struktur nicht ändern, verwaltet aber Mitarbeiter und
Planung.

### E11 – Mehrfachzuweisungen
**Datum:** 2026-12-19 · **Block:** 2
**Entscheidung:** Eine Person kann mehrere Zuweisungen (Rolle + Knoten) haben, die Rechte
addieren sich.

### E12 – Ausleihen innerhalb der direkt übergeordneten Einheit
**Datum:** 2026-12-19 · **Block:** 2
**Entscheidung:** Shopleiter dürfen Mitarbeiter aus Filialen derselben direkt übergeordneten
Einheit sowie aus Pools an dieser Einheit oder darüber direkt einplanen. Sie sehen von ihnen nur
Name und Verfügbarkeit. Eine Genehmigung kommt später.
**Verworfen:** nur über Vorgesetzte; im ganzen Unternehmen; Ebene pro Unternehmen einstellbar.

### E13 – Shop-Mitarbeiter sehen den ganzen Filialplan
**Datum:** 2026-12-19 · **Block:** 2
**Entscheidung:** Shop-Mitarbeiter sehen den veröffentlichten Plan ihrer Filiale (Namen und
Zeiten), aber keine Stammdaten der Kollegen.
**Verworfen:** nur eigene Schichten.

### E14 – Company Admin mit vollen Rechten
**Datum:** 2026-12-19 · **Block:** 2
**Entscheidung:** Der Company Admin darf im Mandanten alles, auch planen.

### E15 – Mitarbeiter und Konten anlegen ab Regionalem Verkaufsleiter
**Datum:** 2026-12-19 · **Block:** 2
**Entscheidung:** Shopleiter legen keine Mitarbeiter oder Benutzerkonten an, das tun Regionale
Verkaufsleiter und höher. Rollen werden nur unterhalb der eigenen Rolle vergeben.
**Verworfen:** Shopleiter legen Shop-Mitarbeiter selbst an.

### E16 – Mitarbeiter und Benutzerkonto getrennt
**Datum:** 2026-12-19 · **Block:** 3
**Entscheidung:** Mitarbeiter (wird eingeplant) und Benutzerkonto (meldet sich an) sind
getrennte Objekte und lassen sich 1:1 verknüpfen. Beide können auch ohne den anderen bestehen.
**Begründung:** Aushilfen ohne Login und Admins ohne Schichten sind im Alltag normal.

### E17 – Login per E-Mail, auch privat
**Datum:** 2026-12-19 · **Block:** 3
**Entscheidung:** Jedes Login braucht eine E-Mail-Adresse, private Adressen sind erlaubt. Wer
kein Login hat, wird trotzdem eingeplant.
**Verworfen:** Benutzername mit Ersatz-E-Mail; SMS-Code.

### E18 – Temporäres Passwort als Standard
**Datum:** 2026-12-19 · **Block:** 3
**Entscheidung:** Neue Konten erhalten standardmässig ein temporäres Passwort. Es wird nur einmal
angezeigt, läuft nach 7 Tagen ab und muss beim ersten Login geändert werden (serverseitig
erzwungen). Der Einladungslink ist die Alternative.
**Hinweis:** Das temporäre Passwort sieht die Führungskraft. Deshalb gelten die Einmalanzeige, der
Ablauf und der Änderungszwang.

### E19 – Pensum in Prozent oder Stundenlohn, mit Historie
**Datum:** 2026-12-19 · **Block:** 3
**Entscheidung:** Festangestellte haben ein Pensum in % der Sollzeit des Mandanten, Aushilfen im
Stundenlohn optional Min./Max. Stunden pro Monat. Änderungen gelten ab einem Datum, die Historie
bleibt erhalten.

### E20 – Stammdaten v1
**Datum:** 2026-12-19 · **Block:** 3
**Entscheidung:** Name, Personalnummer, Kontakt (E-Mail, Telefon), Ein- und Austrittsdatum,
Verankerung, Anstellung. Qualifikationen kommen später.

### E21 – Zukünftige Schichten bei Deaktivierung werden unbesetzt
**Datum:** 2026-12-19 · **Block:** 3
**Entscheidung:** Bei Deaktivierung oder Austritt bleiben zukünftige Schichten bestehen, werden
aber als „unbesetzt“ markiert und lösen eine Warnung beim Planer aus. Vergangene Schichten
bleiben unverändert.
**Verworfen:** Schichten behalten; Schichten löschen.

### E22 – Ein Konto gehört zu einem Unternehmen (v1)
**Datum:** 2026-12-19 · **Block:** 3
**Entscheidung:** Ein Login gehört in v1 zu genau einem Unternehmen. Das Datenmodell lässt
mehrere Unternehmen pro Konto später zu.

### E23 – Passwort-Reset durch Führungskräfte
**Datum:** 2026-12-19 · **Block:** 3
**Entscheidung:** Regionale Verkaufsleiter und höher dürfen für Benutzer im eigenen Ast ein neues
temporäres Passwort erzeugen, das wird protokolliert. „Passwort vergessen“ per E-Mail gibt es
zusätzlich.

### E24 – Öffnungszeiten pro Wochentag mit mehreren Zeitspannen
**Datum:** 2026-12-19 · **Block:** 4
**Entscheidung:** Pro Wochentag gibt es eine oder mehrere Zeitspannen oder „geschlossen“. Ein
Satz gilt ab einem Datum, mit Historie.
**Verworfen:** eine Zeitspanne pro Tag.

### E25 – Feiertage pro Kanton, anpassbar
**Datum:** 2026-12-19 · **Block:** 4
**Entscheidung:** Feiertage werden aus dem Kanton des Standorts vorgeschlagen und lassen sich pro
Standort bestätigen, ändern oder ergänzen. Technisch sind sie Ausnahmen.
**Verworfen:** nur manuelle Pflege.

### E26 – Ausnahmen: geschlossen, abweichend, Zeitraum
**Datum:** 2026-12-19 · **Block:** 4
**Entscheidung:** v1 unterstützt geschlossene Tage, abweichende Tageszeiten und mehrtägige
Zeiträume. Ausnahmen gehen den regulären Zeiten vor.

### E27 – Schichten ausserhalb der Öffnungszeit mit Toleranz
**Datum:** 2026-12-19 · **Block:** 4
**Entscheidung:** Pro Standort gibt es eine Vor- und Nachlaufzeit. Schichten ausserhalb davon
sind erlaubt, lösen aber einen Hinweis aus.
**Verworfen:** frei ohne Prüfung; nur innerhalb der Öffnungszeiten.

### E28 – Standort-Stammdaten v1
**Datum:** 2026-12-19 · **Block:** 4
**Entscheidung:** Name, Filialnummer/Kürzel (eindeutig), Adresse, Kanton, organisatorische
Zuteilung, Vor- und Nachlaufzeit, Status. Kontakt, Typ und Notizen kommen später.

### E29 – Standort nur aktiv/inaktiv
**Datum:** 2026-12-19 · **Block:** 4
**Entscheidung:** Kein Eröffnungs- und Schliessungsdatum in v1, nur aktiv/deaktiviert.
**Hinweis:** Neue Filialen werden erst bei Planungsbeginn aktiviert. Ein Lebenszyklus mit
Datum lässt sich später ergänzen.

### E30 – Seitenleiste auf Desktop, Tab-Leiste mobil
**Datum:** 2026-12-19 · **Block:** 5
**Entscheidung:** Auf Desktop und Tablet eine einklappbare Seitenleiste, auf dem Smartphone eine
Tab-Leiste unten mit rollenabhängigen Einträgen. Module ohne Berechtigung werden ausgeblendet.
**Verworfen:** obere Menüleiste.

### E31 – Installierbare Web-App (PWA)
**Datum:** 2026-12-19 · **Block:** 5
**Entscheidung:** Eine einzige responsive Web-App, installierbar als PWA. Keine native App in v1.
**Verworfen:** nur Browser; eigene native App.

### E32 – Rollenabhängige Startseite
**Datum:** 2026-12-19 · **Block:** 5
**Entscheidung:** Shop-Mitarbeiter starten in „Meine Schichten“, Shopleiter im Wochenplan ihrer
Filiale, Regionalleiter und höher auf dem Dashboard, Platform Admins in der Mandantenübersicht.

### E33 – Wochenplan pro Filiale als Hauptansicht
**Datum:** 2026-12-19 · **Block:** 5
**Entscheidung:** Die Hauptansicht der Einsatzplanung ist der Wochenplan pro Filiale (Mitarbeiter ×
Wochentage), ergänzt durch eine Tagesansicht als Zeitstrahl. Die filialübergreifende Übersicht
kommt später.
**Verworfen:** Tages-Zeitstrahl als Hauptansicht; Regionsübersicht zuerst.

### E34 – Pausen automatisch nach Arbeitsgesetz, anpassbar
**Datum:** 2026-12-19 · **Block:** 6
**Entscheidung:** Die Pause wird nach Arbeitsgesetz vorgeschlagen und lässt sich pro Schicht
ändern. Eine zu kurze Pause löst einen Hinweis aus. Gerechnet wird ohne Pause.
**Verworfen:** manuell ohne Prüfung; Pause mit Uhrzeit.

### E35 – Veröffentlichen pro Filiale und Woche
**Datum:** 2026-12-19 · **Block:** 6
**Entscheidung:** Ein Wochenplan wird als Ganzes veröffentlicht. Spätere Änderungen sind
Entwurfsänderungen, bis erneut veröffentlicht wird. Mitarbeiter sehen nur die veröffentlichte
Fassung, und jede Fassung wird gespeichert.
**Verworfen:** Änderungen sofort sichtbar; Veröffentlichung pro Schicht.

### E36 – Funktionsumfang v1 der Planung
**Datum:** 2026-12-19 · **Block:** 6
**Entscheidung:** v1 umfasst Schichtvorlagen, Woche kopieren, Konflikterkennung, Stunden vs.
Pensum und Drag & Drop. Die Mindestbesetzung folgt als erste Etappe nach v1.

### E37 – Keine Tätigkeiten pro Schicht in v1
**Datum:** 2026-12-19 · **Block:** 6
**Entscheidung:** Schichten haben nur Zeiten und Person.
**Hinweis:** Für eine spätere Mindestbesetzung pro Funktion (z. B. „1 Person an der Kasse“) müssen
Tätigkeiten nachgerüstet werden.

### E38 – Konflikte warnen, Doppelbuchung blockiert
**Datum:** 2026-12-19 · **Block:** 6
**Entscheidung:** Regelverletzungen sind Warnungen, die sich übergehen lassen. Nur eine echte
Doppelbuchung derselben Person zur selben Zeit wird verhindert, auch in der Datenbank.
**Verworfen:** nur Warnungen; streng blockieren.

### E39 – E-Mail an Betroffene beim Veröffentlichen
**Datum:** 2026-12-19 · **Block:** 6
**Entscheidung:** Beim (erneuten) Veröffentlichen erhalten nur Mitarbeiter mit neuen oder
geänderten Schichten eine E-Mail mit Link, ohne Plandetails. In der App werden diese Schichten
markiert.

### E40 – Vergangene Schichten ab Regionalleiter
**Datum:** 2026-12-19 · **Block:** 6
**Entscheidung:** Shopleiter ändern Schichten bis Tagesende, danach korrigieren nur Regionale
Verkaufsleiter und höher. Jede Korrektur wird protokolliert.

### E41 – Mindestbesetzung als erste Etappe nach v1
**Datum:** 2026-12-19 · **Block:** 6
**Entscheidung:** Die Mindestbesetzung kommt nicht in v1, sondern direkt danach. Bis dahin zeigen
offene Schichten den Bedarf.

### E42 – Arbeitsgesetz-Regeln vereinfacht und einstellbar
**Datum:** 2026-12-19 · **Block:** 6
**Entscheidung:** Ruhezeit (11 h), max. 6 Tage am Stück, wöchentliche Höchstarbeitszeit (Standard
50 h) und Pausen werden vereinfacht geprüft. Die Schwellen sind pro Mandant einstellbar. Die
Prüfung ist eine Planungshilfe und keine Rechtsberatung.

### E43 – Next.js + TypeScript
**Datum:** 2026-12-19 · **Block:** 7
**Entscheidung:** Die Web-App wird mit Next.js (App Router) und TypeScript im strict-Modus gebaut.
**Verworfen:** React-SPA mit Edge Functions; andere Frameworks.

### E44 – Hosting Vercel (Frankfurt), Datenbank Supabase Zürich
**Datum:** 2026-12-19 · **Block:** 7
**Entscheidung:** Die App läuft auf Vercel mit Serverfunktionen in Frankfurt, die Datenbank bei
Supabase in Zürich (eu-central-2), Ausweichregion Frankfurt.
**Hinweis:** Beide sind US-Anbieter, die Absicherung erfolgt über DPA und Standardvertragsklauseln.
Das gehört in die Datenschutzerklärung.
**Verworfen:** Schweizer Hoster (mehr Betriebsaufwand); später entscheiden.

### E45 – Drei Umgebungen, nur Migrationen
**Datum:** 2026-12-19 · **Block:** 7
**Entscheidung:** Es gibt drei Umgebungen: lokal (Supabase in Docker), Staging und Produktion.
Datenbankänderungen laufen nur über versionierte Migrationen.

### E46 – E-Mail-Anbieter vor dem Livegang
**Datum:** 2026-12-19 · **Block:** 7
**Entscheidung:** In der Entwicklung landen E-Mails im lokalen Testpostfach. Der Anbieter wird
vor dem Livegang gewählt, der Versand ist austauschbar gebaut.

### E47 – Teststrategie und CI
**Datum:** 2026-12-19 · **Block:** 7
**Entscheidung:** Vitest (Regeln), pgTAP (RLS pro Rolle und Mandant), Playwright (Abläufe) und
GitHub Actions. Ein Merge ist nur mit grünen Tests möglich.
**Begründung:** Bestehende Module dürfen durch Erweiterungen nicht unbeabsichtigt kaputtgehen
(Projektgrundsatz).

### E48 – Eigener storeforce-Look mit Kundenlogo
**Datum:** 2026-12-19 · **Block:** 8
**Entscheidung:** storeforce bekommt einen neutralen eigenen Look. Jedes Unternehmen kann sein
Logo hochladen. Eigene Akzentfarben pro Kunde sind später möglich.

### E49 – Stil ruhig & sachlich, Markenfarbe Petrol
**Datum:** 2026-12-19 · **Block:** 8
**Entscheidung:** Neutrale Grautöne, eine Markenfarbe (Petrol), Farbe nur mit Bedeutung, Linien
statt Schatten, Schrift Inter.
**Verworfen:** freundlich & farbig; klassisch Business.

### E50 – Hell zuerst, Dunkelmodus vorbereitet
**Datum:** 2026-12-19 · **Block:** 8
**Entscheidung:** v1 nur mit hellem Theme. Alle Farben laufen über semantische Tokens.

### E51 – Dichte nach Kontext
**Datum:** 2026-12-19 · **Block:** 8
**Entscheidung:** Kompakt im Wochenplan, komfortabel in Formularen und Listen, mobil 16px-Text
und 44px-Tippflächen.

### E52 – Demo-Unternehmen statt Pilot
**Datum:** 2026-12-19 · **Block:** 9
**Entscheidung:** Gebaut wird mit einem realistischen, frei erfundenen Schweizer
Demo-Unternehmen als Testdaten, das sich auch für Vorführungen eignet.

### E53 – Arbeitsweise Plan → Bau → Abnahme
**Datum:** 2026-12-19 · **Block:** 9
**Entscheidung:** Jede Etappe bekommt einen Detailplan zur Freigabe, dann folgen Bau und Tests,
dann die Abnahme durch den Nutzer. Erst danach wird committet und die nächste Etappe beginnt.
**Verworfen:** mehrere Etappen am Stück.

### E54 – Privates GitHub-Repository
**Datum:** 2026-12-19 · **Block:** 9
**Entscheidung:** Der Code liegt in einem privaten GitHub-Repository, mit CI über GitHub Actions
und späterem Deployment über Vercel.

### E55 – Support-Zugriff nur lesend
**Datum:** 2026-12-19 · **Etappe:** 1
**Entscheidung:** Während einer Support-Freigabe sieht der Platform Admin die Daten des
Unternehmens wie ein Company Admin, kann aber nichts ändern. Die Datenbank verweigert jede
Änderung.
**Verworfen:** lesen und ändern; Wahl pro Freigabe.

### E56 – Feste Freigabedauer
**Datum:** 2026-12-19 · **Etappe:** 1
**Entscheidung:** Eine Support-Freigabe dauert 1 Stunde, 1 Tag oder 7 Tage und ist jederzeit
widerrufbar.
**Verworfen:** freies Enddatum bis 30 Tage.

### E57 – Rollen-Tabelle ab Etappe 1
**Datum:** 2026-12-19 · **Etappe:** 1
**Entscheidung:** `role_assignments` entsteht in Etappe 1 mit der Rolle Company Admin und wird in
Etappe 2 um Organisationsknoten und weitere Rollen erweitert.
**Verworfen:** vorläufiges Merkmal im Profil (hätte eine spätere Überführung gebraucht).

### E58 – Platform Admin nur fürs Onboarding
**Datum:** 2026-12-19 · **Etappe:** 1
**Entscheidung:** Der Platform Admin legt den ersten Company Admin an und kann dessen temporäres
Passwort nur bis zur ersten Anmeldung erneuern. Weitere Company Admins legt das Unternehmen
selbst an. Ein Notfallablauf folgt später als eigener, protokollierter Prozess.
**Begründung:** Sonst könnte sich der Platform Admin selbst Zugang verschaffen und die
Support-Freigabe (E6) umgehen.

### E59 – Logo ohne SVG
**Datum:** 2026-12-19 · **Etappe:** 1
**Entscheidung:** Logos als PNG, JPG oder WebP bis 1 MB, im privaten Speicher pro Unternehmen.
**Begründung:** SVG-Dateien können Skripte enthalten.

### E60 – Schlanke Standorte ab Etappe 2
**Datum:** 2026-12-19 · **Etappe:** 2
**Entscheidung:** Standorte entstehen in Etappe 2 mit Name, Kürzel, Einheit und aktiv/inaktiv,
damit Shopleiter-Rollen von Anfang an echt sind. Etappe 4 ergänzt Stammdaten, Öffnungszeiten
und Feiertage.
**Verworfen:** Standorte erst in Etappe 4.

### E61 – Zuständige am Knoten ab Etappe 2
**Datum:** 2026-12-19 · **Etappe:** 2
**Entscheidung:** Rollen werden an Einheiten und Standorten an bestehende Konten vergeben und
entzogen. „Konto anlegen mit Rolle“ folgt in Etappe 3.
**Verworfen:** Rollenvergabe erst mit den Konten in Etappe 3.

### E62 – Verschieben per Dialog
**Datum:** 2026-12-19 · **Etappe:** 2
**Entscheidung:** Einheiten und Standorte werden über einen Dialog „Verschieben nach …“ mit
Vorschau der Folgen verschoben.
**Verworfen:** Ziehen und Ablegen im Baum (fehleranfällig, schwierig auf Touch-Geräten).

### E63 – Deaktivieren nur ohne Aktives darunter
**Datum:** 2026-12-19 · **Etappe:** 2
**Entscheidung:** Eine Einheit lässt sich nur deaktivieren, wenn darunter keine aktiven
Einheiten oder Standorte mehr hängen.
**Verworfen:** alles darunter mitdeaktivieren.

### E64 – Rolle passt zur Knotenart
**Datum:** 2026-12-19 · **Etappe:** 2
**Entscheidung:** Company Admin an der Wurzel; Verkaufsleiter an Wurzel oder Einheit; Regionaler
Verkaufsleiter an einer Einheit; Shopleiter und Shop-Mitarbeiter an einem Standort.

### E65 – Wurzel-Einheit pro Unternehmen
**Datum:** 2026-12-19 · **Etappe:** 2
**Entscheidung:** Jedes Unternehmen hat genau eine Wurzel-Einheit, die automatisch entsteht.
Damit ist jeder Knoten eine Einheit oder ein Standort, und die Rechteprüfung bleibt einheitlich.
**Hinweis:** Zuständigkeiten werden per Pfadvergleich (`ltree` mit Index) geprüft statt
vorberechnet. Eine Zwischenspeicherung folgt nur, wenn der Lasttest (Etappe 8) sie verlangt.

### E66 – Shop-Mitarbeiter-Rolle aus der Verankerung
**Datum:** 2026-12-20 · **Etappe:** 3
**Entscheidung:** Die Rolle Shop-Mitarbeiter wird automatisch am Hauptstandort vergeben, wandert
bei einem Filialwechsel mit und endet mit Pool, Deaktivierung oder Austritt.
**Verworfen:** Vergabe von Hand.

### E67 – Eine Personenliste
**Datum:** 2026-12-20 · **Etappe:** 3
**Entscheidung:** Konten ohne Mitarbeiter stehen im Modul Mitarbeiter, mit Filter. Sie brauchen
mindestens eine Rolle.
**Verworfen:** separater Bereich unter Administration.

### E68 – Anstellung nur fortschreiben
**Datum:** 2026-12-20 · **Etappe:** 3
**Entscheidung:** Jede Änderung von Art oder Pensum ist ein neuer Eintrag ab einem Datum. Nur der
jüngste Eintrag lässt sich korrigieren oder löschen; ältere sind gesperrt.
**Verworfen:** alle Einträge änderbar.

### E69 – Login endet mit dem Austritt
**Datum:** 2026-12-20 · **Etappe:** 3
**Entscheidung:** Austritt (ab dem Tag nach dem Austrittsdatum) oder Deaktivierung sperren das
verknüpfte Konto automatisch. Eine Reaktivierung gibt es wieder frei.
**Verworfen:** Konto separat sperren.

### E70 – Verschieben nur innerhalb der eigenen Rechte
**Datum:** 2026-12-20 · **Etappe:** 3
**Entscheidung:** Wer einen Mitarbeiter neu verankert, braucht das Recht „Mitarbeiter verwalten“
am alten und am neuen Knoten.

### E71 – Feiertage automatisch wirksam
**Datum:** 2026-12-20 · **Etappe:** 4
**Entscheidung:** Die Feiertage des Kantons gelten ohne Bestätigung als geschlossen. Pro Filiale
und Datum kann man sie mit abweichenden Zeiten öffnen oder auf reguläre Zeiten setzen. Das
präzisiert „bestätigen“ aus Block 4.
**Verworfen:** Wirkung erst nach Bestätigung (unbestätigte Feiertage wären planbar).

### E72 – Feiertagsregeln fest im System
**Datum:** 2026-12-20 · **Etappe:** 4
**Entscheidung:** Die Regeln für die 26 Kantone liegen als Referenzdaten in der Datenbank und
werden vom Entwickler per Update gepflegt. Lokale Abweichungen pflegt das Unternehmen pro Filiale.
**Verworfen:** Bearbeitungsseite für den Platform Admin in v1.

### E73 – Eigenes Modul Standorte
**Datum:** 2026-12-20 · **Etappe:** 4
**Entscheidung:** Stammdaten, Öffnungszeiten, Ausnahmen und Feiertage werden im Modul Standorte
gepflegt. Anlegen, Verschieben und Deaktivieren bleiben in der Organisation, mit Links hin und her.
**Verworfen:** alles in der Organisation.

### E74 – Öffnungszeiten nur fortschreiben
**Datum:** 2026-12-20 · **Etappe:** 4
**Entscheidung:** Neue Öffnungszeiten sind ein neuer Satz ab Datum. Nur der jüngste Satz lässt
sich korrigieren oder löschen, wie bei der Anstellung (E68).
**Verworfen:** alle künftigen Sätze änderbar.

### E75 – Feiertage werden berechnet, nicht kopiert
**Datum:** 2026-12-20 · **Etappe:** 4
**Entscheidung:** Die Feiertage einer Filiale entstehen bei jeder Abfrage aus den Kantonsregeln.
Gespeichert wird nur eine abweichende Wahl, und zwar als Ausnahme mit Verweis auf den Feiertag.
Für die Planung gibt es eine einzige Logik (`public.location_days`).
**Begründung:** kein Job zum Jahreswechsel; eine korrigierte Regel wirkt sofort überall.

### E76 – Warnungen beim Speichern
**Datum:** 2026-12-20 · **Etappe:** 5
**Entscheidung:** Der Schicht-Dialog zeigt Konflikte schon während der Eingabe. Speichern geht
ohne Rückfrage, die Schicht trägt danach ein Warnzeichen mit Text. Nur eine Doppelbuchung sperrt
das Speichern (E38).
**Verworfen:** Bestätigung „Trotzdem speichern“ bei jeder Warnung.

### E77 – Planungsregeln in der Administration
**Datum:** 2026-12-20 · **Etappe:** 5
**Entscheidung:** Ruhezeit (8–24 h), Arbeitstage am Stück (1–13), wöchentliche
Höchstarbeitszeit (1–80 h) und die Schwelle für Stundenabweichungen (0–100 %) stellt der Company
Admin unter Administration ein. Standard: 11 h, 6 Tage, 50 h, 10 %.
**Verworfen:** vorerst nur Standardwerte.

### E78 – Keine Schichten über Mitternacht in v1
**Datum:** 2026-12-20 · **Etappe:** 5
**Entscheidung:** Eine Schicht beginnt und endet am selben Tag, spätestens um 24:00. Im Zeitfeld
steht 00:00 für Mitternacht.
**Verworfen:** Schichten in den Folgetag.

### E79 – Vorlagen nach Ebene, ohne Farbe
**Datum:** 2026-12-20 · **Etappe:** 5
**Entscheidung:** Unternehmensvorlagen pflegt der Company Admin (Administration), Filialvorlagen
pflegt, wer die Filiale planen darf (Einsatzplanung → Vorlagen verwalten). Vorlagen werden nur
deaktiviert. Sie haben keine Farbe, weil das Designsystem dekorative Farbe ausschliesst; die
Schichtkarte zeigt den Namen der Vorlage.
**Verworfen:** nur Company Admin; alle Planer alles; Farbe pro Vorlage.

### E80 – Sollzeit anteilig pro Kalendertag
**Datum:** 2026-12-20 · **Etappe:** 5
**Entscheidung:** Die Wochensollzeit (Pensum × Sollarbeitszeit) wird zu je 1/7 auf die
Kalendertage mit Anstellung verteilt. So stimmen Wochen- und Monatswerte auch bei Eintritt,
Austritt und Pensumwechsel mitten in der Periode. Der Monat im Wochenplan ist der Monat des
Donnerstags der Woche.

### E81 – Konflikte werden berechnet, nicht gespeichert
**Datum:** 2026-12-20 · **Etappe:** 5
**Entscheidung:** Warnungen entstehen bei jeder Anzeige neu aus den aktuellen Schichten
(`public.check_shift`, `public.week_conflicts`). Ändert sich eine andere Schicht, stimmt die
Warnung trotzdem. Nur die Doppelbuchung sichert zusätzlich eine Datenbankregel.

