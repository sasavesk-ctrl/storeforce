# storeforce – Arbeitsregeln für Claude

- Konzept in `docs/konzept/` und Entscheidungen in `docs/entscheidungen.md` sind verbindlich.
  Vor Arbeiten an einem Modul das zugehörige Konzept lesen.
- Keine grundlegenden Produkt- oder Architekturentscheidungen ohne Rückfrage. Neue
  Entscheidungen fortlaufend nummeriert (E55 …) im Entscheidungslog festhalten.
- Arbeitsweise pro Etappe (E53): Detailplan zur Freigabe → Bau mit Tests → Abnahme durch den
  Nutzer → erst dann Commit/PR. Etappenplan: `docs/konzept/09-etappen.md`.
- Bestehende Module dürfen nicht unbeabsichtigt beeinträchtigt werden: alle Tests (Vitest,
  pgTAP-RLS, Playwright) müssen grün sein.
- Sicherheit: RLS auf jeder Tabelle, Service-Key nur serverseitig, schreibende Abläufe
  serverseitig validieren und berechtigungsprüfen.
- Sprache der App und der Dokumentation: Deutsch (Schweiz, „ss“), Texte nur über
  Übersetzungsdateien.
- Design: Tokens und Regeln aus `docs/design/` (Brand-Book `README.md`).
- Kommunikation mit dem Nutzer auf Deutsch, technische Dinge verständlich erklären, Rückfragen
  themenweise stellen.
