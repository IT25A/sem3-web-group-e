# Wissenschaftlicher Text – Gliederung und Abgabe

Der fertige Text liegt in [`wissenschaftlicher-text.md`](./wissenschaftlicher-text.md) (Quelle) und als [`SchulKompass_Wissenschaftlicher_Text.docx`](./SchulKompass_Wissenschaftlicher_Text.docx) (erzeugt mit `pandoc wissenschaftlicher-text.md -o SchulKompass_Wissenschaftlicher_Text.docx --toc --toc-depth=3 --number-sections`).

## Formale Vorgaben
- Ein gemeinsamer Text für 3 Personen, mindestens **1800 Wörter** (aktuell ca. 2.600 im Fließtext), **kein Abstract**, Quellenverweise, Abgabe als **PDF in Moodle** bis **So, 20.12.2026, 23:59** plus Link zum Repository.

## Gliederung (Prüfungs-Mapping)
1. **Anwendung und Problemstellung** – Problem, Zielgruppe, Eignung als SPA und als Serveranwendung mit Web-API
2. **Frontend-Framework Vue 3** – Begründung der Wahl, Kernaspekte (SFC, Reaktivität, Vue Router, Vite)
3. **Schnittstellentechnologie und Backend-Architektur** – REST mit Express und SQLite, RMM Level 2, Authentifizierung, Pagination/Filter, Kalender-Endpoint
4. **Technische Umsetzung** – Mono-Repo, Docker-Deployment, Zuordnung der 9 API-Interaktionen zu Routen (Tabelle 1), Formulare, localStorage-CRUD, Barrierefreiheit, Tests
5. **Abschließende Bewertung und Ausblick** – Vue vs. React/Angular/Svelte; REST vs. GraphQL; Hilfestellungen, Hindernisse, Ausbauideen

## Vor dem Export noch zu tun
- Deckblatt: Matrikelnummern und Ausbildungsbetriebe eintragen.
- Ehrenwörtliche Erklärung: KI-Hinweis beibehalten und KI-Verzeichnis als Anhang ergänzen oder den Satz streichen.
- Zahlen prüfen, falls sich der Code noch ändert (Tests, Coverage, Endpoint-Anzahl) und die Wortzahl kontrollieren.
- Word-Datei öffnen, Inhaltsverzeichnis aktualisieren (Rechtsklick → Felder aktualisieren) und als PDF exportieren.
