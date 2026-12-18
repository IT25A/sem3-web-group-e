# Wissenschaftlicher Text – Gliederung (Kombinierte Abgabe, 3 Personen)

## Formale Vorgaben (Folien 10, 12, 14, 15, 17, 19, 20)
- **Abgabe:** 1 gemeinsamer wissenschaftlicher Text als PDF in Moodle (bis **So, 20.12.2026, 23:59**)
- **Umfang:** Mindestens **1800 Wörter** bei 3 Personen (kombiniertes Projekt Web & API) → **Ziel: 1900–2000 Wörter** Fließtext als Puffer
- **Pflicht:** Quellenverweise (wissenschaftlich / offizielle Dokumentationen, einheitlich zitiert)
- **Verboten / Optional:** **Kein Abstract** · Einleitung und Fazit sind optional
- **Autoren-Aufteilung:** ~600–650 Wörter pro Person (3 Personen)

---

## Gliederung mit Prüfungs-Mapping

### 1. Anwendung & Problemstellung (~300 Wörter) — *Leistungsmerkmal Web #8 & API #8*
- Welches konkrete Problem löst die Anwendung und für welche Zielgruppe?
- **Warum als Web-App (SPA) geeignet?** (plattformunabhängig, kein Installationsaufwand, direkte Reaktivität im Browser, Offline-/Local-Storage-Nutzung)
- **Warum als Serveranwendung mit Web-API geeignet?** (zentrale Datenhaltung, Mehrbenutzer-/Geräte-Synchronisation, Authentifizierung, serverseitiges Filtern & Paginieren)

### 2. Frontend-Framework (~450 Wörter) — *Leistungsmerkmal Web #7*
- Gewähltes Framework: **Vue 3** (Composition API mit `<script setup>`) + **Vue Router 5** + **Vite 8**
- **Begründung der Wahl** (Team-Vorkenntnisse, Lernkurve in 11 Tagen, Ökosystem für Routing/State/Tests)
- **Kernaspekte des Frameworks** (Komponentenmodell, Reaktivitäts-/Rendering-Prinzip, Client-seitiges Routing für die SPA, State-Management, Build-Pipeline zu HTML/CSS/JS)

### 3. API-Technologie & Backend-Framework (~450 Wörter) — *Leistungsmerkmal API #7*
- Gewählte Schnittstellentechnologie (`REST` / `GraphQL` – `_TODO_`) und Backend-Framework (`_TODO_`)
- **Begründung der Wahl** (Eignung für die Ressourcenstruktur, nahtlose Integration ins Mono-Repo / JSON-Austausch, Entwicklungsgeschwindigkeit)
- **Kernaspekte der API-Technologie** (Ressourcen-/Endpoint-Design, HTTP-Verben & Statuscodes bzw. Schema-Typen, Richardson-Maturity-Model Level 2/3, Authentifizierung, Pagination & Filter-Strategie)

### 4. Umsetzung & Architektur (~200 Wörter) — *Basismerkmal Projektbeschreibung*
- Gesamtarchitektur im Mono-Repo (`frontend/` ↔ HTTP-API ↔ `backend/` ↔ Datenbank)
- Zusammenspiel der 12 Unterseiten mit allen 9 API-Endpoints (100 %-Abdeckung)
- Kurzüberblick über Datenmodell, Formularvalidierung (> 3 Felder) und Client-Storage-CRUD

### 5. Abschließende Bewertung & Ausblick (~500 Wörter) — *Begeisterungsmerkmal Folien 14 & 19*

#### 5.1 Bewertung des Frontend-Frameworks (~250 Wörter) — *Folie 14*
- War das Framework eine gute oder schlechte Wahl für den Anwendungsfall?
- Herausstechende Hilfestellungen (z. B. DevTools, Routing, Testing) vs. konkrete Hindernisse im Projekt
- Fundierter Vergleich mit anderen bekannten Technologien/Frameworks (z. B. React / Vue / Svelte / Angular)
- Ausblick mit konkreten Featureideen für das Frontend

#### 5.2 Bewertung der Schnittstellentechnologie (~250 Wörter) — *Folie 19*
- War die API-Technologie eine gute oder schlechte Wahl für den Anwendungsfall?
- Herausstechende Hilfestellungen vs. konkrete Hindernisse (z. B. Over-/Underfetching, Auth, Filter-Design, CORS)
- **Abweichende Architekturentscheidungen im Vergleich zu anderen in Betracht gezogenen Technologien** (z. B. was bei GraphQL statt REST — oder umgekehrt — anders gebaut worden wäre)
- Ausblick mit konkreten API-/Backend-Featureideen

### 6. Quellenverzeichnis *(zählt nicht zur Wortzahl)*
- Einheitliche Quellenangaben (offizielle Dokumentationen, RFCs, Fachartikel — während der Entwicklung direkt hier sammeln)

---

## Laufende Notizen während der Entwicklung (ab Tag 1 befüllen)
- **Begründungen für die Tech-Wahl:**
  - *Frontend:* Vue 3 (`<script setup>`, `reactive`/`ref`/`computed`), Vue Router mit `requiresAuth`-Guard und Vite für schnelles HMR und optimierte Builds (inkl. `.wasm`-Asset-Bundling).
- **Hilfestellungen (Frontend / Backend):**
  - *Frontend:* Vue DevTools, Vitest mit `@vue/test-utils` und `@vitest/coverage-v8`, Oxlint + ESLint + Prettier sowie direkte Integration von WebAssembly (`stats.wasm`) ohne externe Toolchain.
- **Konkrete Hindernisse & gelöste Bugs (Frontend / Backend):**
  - *Frontend:* Kontrastprobleme bei Links, Fehlertexten und Eingabefeld-Rahmen im Light-/Dark-Mode (behoben über WCAG-2.1-AA-Tokens inkl. ≥ 3:1 Non-Text-Contrast), veraltetes `clip: rect(...)` in `.sr-only` (ersetzt durch `clip-path: inset(50%)`), Race-Conditions beim schnellen Filtern und Wechseln zwischen Edit-/Create-Routen (`requestSeq`), `i32`-Overflow- und `.5`-Rundungsabweichungen zwischen WebAssembly und JS-Fallback (behoben über `f64`-Akkumulation und `f64.floor(x + 0.5)`) sowie fehlerhafte Statuscode-Übersetzung bei 401-/Netzwerk-Fehlern im `formatApiError`-Helper.
- **Abweichende Architekturentscheidungen vs. Alternative:**
- **Gesammelte Quellen (URL + Zugriffsdatum):**
  - Vue.js Dokumentation: https://vuejs.org/ (Zugriff: 18.12.2026)
  - Vue Router Dokumentation: https://router.vuejs.org/ (Zugriff: 18.12.2026)
  - Vite Dokumentation: https://vite.dev/ (Zugriff: 18.12.2026)
  - Vitest Dokumentation: https://vitest.dev/ (Zugriff: 18.12.2026)
  - MDN WebAssembly: https://developer.mozilla.org/en-US/docs/Web/API/WebAssembly (Zugriff: 18.12.2026)
  - W3C WCAG 2.1 Richtlinien: https://www.w3.org/TR/WCAG21/ (Zugriff: 18.12.2026)
  - W3C HTML Living Standard / Nu Html Checker: https://validator.w3.org/nu/ (Zugriff: 18.12.2026)
