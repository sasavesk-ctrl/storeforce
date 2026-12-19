# Block 8 – Designsystem

Status: **freigegeben** (2026-12-19)
Zugehörige Entscheidungen: E48–E51 in [../entscheidungen.md](../entscheidungen.md)

Visuelle Vorschau (Artifact): https://claude.ai/artifact/2K4Tw4kHwNAGeeUGR7dtGr
Arbeitskopie im Repo: [../design/](../design/) – Brand-Book `README.md`, `tokens.json`,
Bausteine unter `components/`.

## Kurzfassung

- **Stil:** ruhig und sachlich: neutrale Grautöne, eine Markenfarbe **Petrol** (`#0e6e6b`).
  Farbe nur mit Bedeutung: Petrol = Aktion/veröffentlicht, Orange = Warnung/offen,
  Rot = blockierend/löschen, Grün = Erfolg.
- **Schrift:** Inter, 7 Stufen (28/20/16/14/14 fett/12/16 mobil), Zeiten mit tabellarischen Ziffern.
- **Raster:** 4px-Schritte, Radien 4/6/10, Linien statt Schatten.
- **Dichte:** kompakt im Wochenplan, komfortabel in Formularen, mobil 16px und 44px-Tippflächen.
- **Schichtzustände:** veröffentlicht (Petrol-Fläche), Entwurf (gestrichelt + Punkt), offen
  (Orange + „Offen“), Warnung (Symbol + Text), ausgeliehen (Filialkürzel), blockiert (Rot).
  Zustände werden nie nur über Farbe unterschieden.
- **Theme:** nur hell in v1, alle Farben als semantische Tokens, damit ein Dunkelmodus später
  ohne Umbau möglich ist.
- **Kundenlogo** oben in der Seitenleiste, die storeforce-Marke nur klein.
- **Kontrast:** Alle Textfarben erreichen auf ihren Flächen mindestens 4,5:1 (WCAG AA), Ränder
  von Bedienelementen mindestens 3:1.

## Bausteine im Entwurf

Button · Status-Badge · Schichtkarte · Eingabefeld · Hinweis · Wochenplan · Meine Schichten (mobil)

## Umsetzung im Code (später)

Die Tokens werden 1:1 in Tailwind/CSS-Variablen übernommen, die Bausteine als
shadcn/ui-Komponenten gebaut. Die Vorschauen zeigen das Ziel-Aussehen, sie sind kein
Produktionscode.
