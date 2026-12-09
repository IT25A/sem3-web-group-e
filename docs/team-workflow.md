# Team-Workflow (3 Personen, ein Mono-Repo)

## 1. Git-Regeln
- `main` ist jederzeit lauffähig und baut ohne Fehler.
- Gearbeitet wird ausschließlich in Feature-/Fix-Branches: `feat/<thema>` oder `fix/<thema>`.
- Merges in `main` nur per Pull Request (mit Checkliste aus `.github/pull_request_template.md`) und mindestens **1 Review** durch ein Teammitglied.
- Commit-Nachrichten im Conventional-Commits-Format: `feat: ...`, `fix: ...`, `docs: ...`, `test: ...`, `chore: ...`.
- **Deadline:** Es zählen nur Commits vor **Sonntag, 20.12.2026, 23:59**. Letzter Merge auf `main` spätestens am **20.12. mittags**, danach nur noch Notfall-Fixes.

## 2. Contract-First-Prinzip (ab Tag 1)
Um Blockaden zwischen Frontend und Backend zu vermeiden, werden an Tag 1 alle **9 Endpoints** inkl. HTTP-Methode, Pfad, Query-Parametern, Request-/Response-JSON und Statuscodes in [`docs/requirements-matrix.md`](./requirements-matrix.md) festgelegt:
- Frontend kann sofort gegen definierte JSON-Schemas/Mocks entwickeln, während Backend die echten Endpoints baut.
- Jeder neu gebaute oder geänderte Endpoint wird sofort in der Matrix markiert und im Frontend angebunden (Basismerkmal Kombination: **Webseite muss alle Endpoints nutzen**).

## 3. Aufgabenverteilung (Vorschlag für 3 Personen)

Die Verteilung trennt nicht starr nach „nur Frontend“ / „nur Backend“, sondern nach vertikalen Arbeitspaketen inkl. zugehöriger Tests:

| Person | Schwerpunkt Technik | Schwerpunkt Prüfungskriterien |
|---|---|---|
| **Person A** | Backend-Kern: 9 Endpoints, Datenbank-Persistenz, Pagination + Filter (min. 3 Eigenschaften), Auth + Registrierung | Richardson Level 2 (optional Level 3), CRUD-API, Backend-Tests (≥ 30 % Line-Coverage), API-Doku |
| **Person B** | Frontend-Kern: SPA-Routing (12 Unterseiten), API-Client & Anbindung aller Endpoints, Formular (> 3 Felder) + Submit-Logik | Alle 12 Routen & 9+ API-Interaktionen, keine Deprecations, Integration aller Backend-Endpoints |
| **Person C** | Frontend-Features & Qualität: Client-Storage (CRUD), UI/UX + Responsive/Dark-Mode, Frontend-Tests (≥ 30 % Line-Coverage), Zweitbrowser- & W3C-Check | Client-Storage-CRUD, Animationen/Responsive, `docs/architecture.md` & `docs/code-style.md` |

### Gemeinsamer wissenschaftlicher Text (Pflicht: mind. 1800 Wörter)
- Bei **3 Personen** und **kombinierter Abgabe** sind **mind. 1800 Wörter** vorgeschrieben (kein Abstract; Quellenverweise Pflicht).
- Aufteilung: **je ca. 600–650 Wörter pro Person** (ergibt ~1850–1950 Wörter inkl. Puffer) gemäß [`docs/wissenschaftlicher-text-gliederung.md`](./wissenschaftlicher-text-gliederung.md):
  - **Person A:** Kapitel 3 (API-Technologie) + Kapitel 5.2 (Bewertung API inkl. abweichender Architekturentscheidungen)
  - **Person B:** Kapitel 2 (Frontend-Framework) + Kapitel 5.1 (Bewertung Framework inkl. Vergleich)
  - **Person C:** Kapitel 1 (Anwendung & Problemstellung für Web-App + Web-API) + Kapitel 4 (Umsetzung & Architektur) + finale Redaktion/Quellenprüfung

## 4. Verbindliche Code- & Abnahme-Konventionen
- **Doc-Kommentare:** Jede `public`-Funktion/Methode (exportierte Funktionen, API-Handler, Services, Stores) erhält einen Dokumentationskommentar (z. B. JSDoc/TSDoc) — Pflicht-Leistungsmerkmal in **beiden** Modulteilen.
- **Standards:** Kein deprecated HTML/CSS/JS; HTML mit dem W3C-Validator prüfen.
- **Browserkompatibilität:** Alle User-Flows in Chrome **und** einem zweiten Browser (Firefox oder Edge) testen.
- **Kano-Priorität:** Zuerst alle Basis- und Leistungsmerkmale komplett und bugfrei fertigstellen; Begeisterungsmerkmale erst danach ausbauen.
