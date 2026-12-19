# Block 2 – Rollen & Berechtigungen

Status: **freigegeben** (2026-12-19)
Zugehörige Entscheidungen: E9–E15 in [../entscheidungen.md](../entscheidungen.md)

## Grundprinzip: Rolle + Knoten

Eine Berechtigung ist immer eine **Zuweisung = Rolle + Knoten im Organisationsbaum**.

- Die **Rolle** legt fest, *was* jemand darf.
- Der **Knoten** (Unternehmen, Organisationseinheit oder Standort) legt fest, *wo* das gilt:
  am Knoten selbst und im ganzen Ast darunter.
- Eine Person kann **mehrere Zuweisungen** haben, die Rechte addieren sich.
  Beispiel: Shopleiter an Filiale A **und** Shopleiter an Filiale B.
- Die Rollen sind in v1 **fest definiert**. Unternehmen dürfen nur ihre **Bezeichnungen anpassen**
  (z. B. „Filialleiter“ statt „Shopleiter“).

## Rollen

| Rolle | Typischer Knoten | Kurzbeschreibung |
|---|---|---|
| Platform Admin | – (ausserhalb der Mandanten) | Betreibt die Plattform und die Mandanten |
| Company Admin (IT) | Unternehmen (Wurzel) | Superuser des Mandanten, darf alles inklusive Planung |
| Verkaufsleiter | Unternehmen oder Einheit | Gestaltet die **Struktur** und führt seinen Ast |
| Regionaler Verkaufsleiter | Einheit (Region/Team) | Führt den **Betrieb**: Mitarbeiter und Planung im Ast, ändert die Struktur nicht |
| Shopleiter | Standort | Plant seine Filiale(n) operativ |
| Shop-Mitarbeiter | Standort (aus der Verankerung) | Sieht Pläne und eigene Daten |

## Berechtigungsmatrix (v1)

Legende: ✅ darf · 👁 nur lesen · ➖ kein Zugriff · „Ast“ = am zugewiesenen Knoten und darunter

| Bereich | Company Admin | Verkaufsleiter | Reg. Verkaufsleiter | Shopleiter | Shop-Mitarbeiter |
|---|---|---|---|---|---|
| **Organisation**: Einheiten anlegen, ändern, verschieben, deaktivieren | ✅ alles | ✅ Ast | 👁 Ast | 👁 eigener Pfad | ➖ |
| **Ebenentypen & Rollenbezeichnungen** | ✅ | ➖ | ➖ | ➖ | ➖ |
| **Standorte**: anlegen, verschieben, deaktivieren | ✅ | ✅ Ast | ➖ | ➖ | ➖ |
| **Standorte**: Stammdaten und Öffnungszeiten bearbeiten | ✅ | ✅ Ast | ✅ Ast | 👁 eigene | 👁 eigene (Adresse, Zeiten) |
| **Mitarbeiter**: anlegen, bearbeiten, deaktivieren | ✅ | ✅ Ast | ✅ Ast | ➖ | ➖ |
| **Mitarbeiter**: Stammdaten inkl. Pensum ansehen | ✅ | ✅ Ast | ✅ Ast | 👁 eigene Filiale(n) | 👁 nur sich selbst |
| **Mitarbeiter**: Name und Verfügbarkeit fürs Ausleihen | ✅ | ✅ Ast | ✅ Ast | 👁 direkte übergeordnete Einheit + Pools darüber | ➖ |
| **Benutzerkonten**: anlegen, einladen, (de)aktivieren | ✅ | ✅ Ast | ✅ Ast | ➖ | ➖ |
| **Rollen vergeben** | ✅ alle Mandantenrollen | bis Reg. Verkaufsleiter | bis Shopleiter | ➖ | ➖ |
| **Einsatzplanung**: Entwürfe erstellen, ändern, veröffentlichen | ✅ | ✅ Ast | ✅ Ast | ✅ eigene Filiale(n) | ➖ |
| **Einsatzplanung**: fremde Mitarbeiter einplanen | ✅ | ✅ Ast | ✅ Ast | ✅ aus direkter übergeordneter Einheit + Pools darüber | ➖ |
| **Einsatzplanung**: veröffentlichte Pläne ansehen | ✅ | ✅ Ast | ✅ Ast | ✅ eigene Filiale(n) | 👁 Filialplan (Namen + Zeiten) + eigene Einsätze überall |
| **Entwürfe ansehen** | ✅ | ✅ Ast | ✅ Ast | ✅ eigene Filiale(n) | ➖ |
| **Mandanteneinstellungen** | ✅ | ➖ | ➖ | ➖ | ➖ |
| **Support-Freigabe für den Platform Admin erteilen** | ✅ | ➖ | ➖ | ➖ | ➖ |
| **Audit-Log ansehen** | ✅ | 👁 Ast | ➖ | ➖ | ➖ |

**Platform Admin:** verwaltet Mandanten, deren Status und den ersten Company Admin. Auf
Mandantendaten greift er nur mit aktiver, zeitlich begrenzter Support-Freigabe zu (E6), und jeder
Zugriff wird protokolliert.

## Regeln

1. **Keine Rechteausweitung:** Niemand vergibt eine Rolle, die gleich hoch oder höher ist als die
   eigene (Ausnahme: Company Admin), und niemand vergibt Rollen ausserhalb seines Asts.
2. **Ausleihen:** Ein Shopleiter darf Mitarbeiter einplanen, die in derselben direkt übergeordneten
   Einheit verankert sind wie seine Filiale, sowie Mitarbeiter aus Pools an dieser Einheit oder
   darüber. Er sieht von ihnen nur Name und Verfügbarkeit. Der Heim-Shopleiter sieht den Einsatz
   sofort. Ein Genehmigungsschritt kommt später mit dem Genehmigungsmodul.
3. **Ausgeliehene Mitarbeiter** sehen ihre Einsätze an fremden Filialen in „Meine Schichten“ und
   den Plan der fremden Filiale für die Tage, an denen sie dort eingesetzt sind.
4. **Mindestens ein aktiver Company Admin** pro Mandant. Der letzte kann weder deaktiviert noch
   herabgestuft werden.
5. **Deaktivierte Benutzer** verlieren sofort jeden Zugriff. Ihre Zuweisungen und ihre Historie
   bleiben erhalten.
6. **Berechtigungen werden in der Datenbank durchgesetzt (RLS)**, nicht nur in der Oberfläche.
   Die Oberfläche blendet zusätzlich aus, was jemand nicht darf.

## Technische Umsetzung (vorläufig)

- Tabelle `role_assignments` (user, rolle, knoten) mit Gültigkeit, Historie und Soft-Delete.
- Die Rechte pro Rolle stehen als feste Liste im Code bzw. in der Datenbank (Rolle → Aktionen).
  Damit sind frei definierbare Rollen später möglich, ohne den Unterbau zu ändern.
- Eine Hilfsfunktion `visible_nodes(user)` bzw. `can(user, aktion, knoten)` wird in RLS
  verwendet. Die Zuständigkeiten werden vorberechnet, damit sie schnell sind.
- Automatisierte RLS-Tests pro Rolle und Mandant, mit Gegenproben, dass ein Zugriff verweigert
  wird.
