# storeforce – Designsystem

storeforce ist eine Web-App für die Personaleinsatzplanung von Unternehmen mit mehreren
Verkaufsstandorten. Das Designsystem ist **ruhig und sachlich**: viel Weissraum, neutrale
Grautöne, eine einzige Markenfarbe (Petrol). Farbe kommt nur dort zum Einsatz, wo sie etwas
bedeutet: Status, Warnung, Fehler. So fallen Konflikte im Wochenplan sofort auf.

Status: Entwurf v1 (2026-12-19), nur ein helles Theme. Alle Farben laufen über semantische
Tokens, ein Dunkelmodus kann später als zweites Theme ergänzt werden, ohne Komponenten zu ändern.

## Grundsätze

1. **Farbe heisst etwas.** Petrol (`brand`) steht für Aktion, Auswahl und „veröffentlicht“,
   Orange (`warning`) für Warnungen und offene Schichten, Rot (`danger`) nur für Blockierendes
   (Doppelbuchung) und Löschen. Dekorative Farbe gibt es nicht.
2. **Linien statt Schatten.** Struktur entsteht über Haarlinien (`line`). Schatten nur für
   Ebenen über der Seite: Dialoge, Menüs, gezogene Schichten (`shadow-overlay`).
3. **Dichte nach Kontext.** Der Wochenplan ist kompakt (Schichtkarten 12px-Text,
   `space-2`-Raster), Formulare und Listen sind komfortabel (14px, `space-4`). Auf dem
   Smartphone gilt 16px-Text und eine Tippfläche von mindestens 44 × 44px.
4. **Zustände nie nur über Farbe.** Ein Entwurf hat einen gestrichelten Rand, eine offene
   Schicht ein Symbol und die Beschriftung „Offen“, eine Warnung ein Symbol plus Text.
5. **Zahlen stehen ruhig.** Zeiten und Stunden immer mit tabellarischen Ziffern
   (`font-variant-numeric: tabular-nums`), damit Spalten sauber untereinander stehen.

## Sprache & Tonalität

- Deutsch für die Schweiz: **ss statt ß**, Datum `Mo, 16.03.`, Zeit `07:30–16:00` mit Halbgeviertstrich,
  Stunden `33,6 h`, Kalenderwoche `KW 12`.
- Kurz, sachlich, freundlich, Du-Form für Mitarbeiter-Ansichten („Deine Schichten“), neutrale Form
  in Verwaltungsansichten („Mitarbeiter anlegen“).
- Buttons beginnen mit dem Verb: „Woche veröffentlichen“, „Schicht hinzufügen“. Kein „OK“.
- Warnungen sagen, was los ist und was zu tun ist: „Ruhezeit nur 9 h (min. 11 h) – Beginn
  verschieben oder bewusst übergehen.“
- Keine Ausrufezeichen, keine Emojis, keine Fachbegriffe aus der Technik.

## Farben

| Rolle | Token | Einsatz |
|---|---|---|
| Hintergrund | `surface`, `surface-raised`, `surface-sunken` | Seite, Karten und Raster, geschlossene Tage |
| Linien | `line`, `line-strong` | Haarlinien, Eingabe- und Entwurfsränder |
| Text | `ink`, `ink-muted`, `ink-subtle` | Haupt-, Sekundär-, Platzhaltertext |
| Marke & Aktion | `brand`, `brand-strong`, `brand-soft`, `on-brand` | Primärbutton, Auswahl, veröffentlichte Schicht |
| Warnung / offen | `warning`, `warning-soft` | Konfliktwarnungen, offene Schichten |
| Fehler | `danger`, `danger-soft` | Doppelbuchung, Löschen |
| Erfolg | `success`, `success-soft` | „Veröffentlicht“, Erfolgsmeldungen |
| Fokus | `focus` | Tastaturfokus, immer sichtbar |

Alle Textfarben erreichen auf ihren angegebenen Flächen mindestens 4,5:1 (siehe Token-Notizen).
Text auf `brand` ist immer `on-brand`.

### Schichtzustände im Plan

| Zustand | Fläche | Rand | Zusatz |
|---|---|---|---|
| Veröffentlicht | `brand-soft` | 1px `brand` links-voll (3px) | – |
| Entwurf (neu/geändert) | `surface-raised` | 1px gestrichelt `line-strong` | Punkt „geändert“ in `brand` |
| Offen (unbesetzt) | `warning-soft` | 1px `warning` | Symbol + „Offen“ |
| Mit Warnung | wie Zustand | wie Zustand | Warnsymbol in `warning` + Tooltip |
| Blockiert (Doppelbuchung) | `danger-soft` | 1px `danger` | wird nicht gespeichert, Fehlermeldung |
| Ausgeliehen | wie Zustand | wie Zustand | Filialkürzel „ZH-02“ in `ink-muted` |

## Typografie

Eine Schriftfamilie: **Inter** (Google Fonts, später als eigene Datei gehostet, nDSG). Ersatz:
Helvetica Neue, Arial, Systemschrift. Stufen: `display` 28, `title` 20, `heading` 16, `body` 14,
`body-strong` 14/600, `caption` 12/500, `mobile-body` 16. Ziffern im Plan und in Stundensummen
immer tabellarisch.

## Abstände, Radien, Schatten

- Raster in 4px-Schritten: `space-1` 4 · `space-2` 8 · `space-3` 12 · `space-4` 16 · `space-6` 24 · `space-8` 32.
- Radien: `radius-sm` 4 (Schichten, Badges) · `radius-md` 6 (Buttons, Felder) · `radius-lg` 10
  (Karten, Dialoge) · `radius-full` (Avatare).
- Schatten: `shadow-raised` (kaum sichtbar), `shadow-overlay` (Dialoge, Drag).

## Layout

- **Desktop/Tablet:** Seitenleiste 240px (eingeklappt 64px) auf `surface-raised` mit Rand `line`,
  Inhalt auf `surface` mit Seitenrand `space-6`. Oben eine 56px-Leiste mit Bereichswähler.
- **Smartphone:** Tab-Leiste unten, 64px hoch, max. 5 Einträge, aktiver Eintrag in `brand`.
- Kundenlogo erscheint oben in der Seitenleiste (max. 32px hoch), storeforce-Marke nur klein im
  Fuss.

## Symbole

Linien-Symbole 20px (mobil 24px), Strichstärke 1.75, abgerundete Enden – z. B. Lucide
(Open Source). Symbole erben die Textfarbe. Ein Symbol steht nie allein für einen Zustand,
es gibt immer Text oder einen Tooltip.

## Bausteine

Button · Status-Badge · Schichtkarte · Eingabefeld · Hinweis · Wochenplan · Meine Schichten (mobil).
Die Vorschauen zeigen das Aussehen, umgesetzt werden die Bausteine später als React-Komponenten
(shadcn/ui + Tailwind) im Code mit genau diesen Tokens.
