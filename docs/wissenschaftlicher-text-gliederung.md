# Wissenschaftlicher Text – Gliederung (Kombinierte Abgabe, 3 Personen)

> **Aktueller Stand:** Ausformulierter, stilistisch überarbeiteter Text liegt in [`SchulKompass_Wissenschaftlicher_Text_final.docx`](./SchulKompass_Wissenschaftlicher_Text_final.docx) vor (neue Kopie, da [`SchulKompass_Wissenschaftlicher_Text_aktualisiert.docx`](./SchulKompass_Wissenschaftlicher_Text_aktualisiert.docx) in Word geöffnet war).  
> **Repository:** `https://github.com/IT25A/sem3-web-group-e` · **Gutachter:** Lucas Rahn (`hwr-rahnl` / `e_rahnl@doz.hwr-berlin.de`)  
> **Umfang im aktuellen Text:** **2.345 Wörter Fließtext** (Kapitel 1–5 ohne Überschriften, Tabelle 1 und Platzhalter — Ziel ≥ 1.800 Wörter deutlich erfüllt).

## Formale Vorgaben (Folien 10, 12, 14, 15, 17, 19, 20, 21, 22)
- **Abgabe:** 1 gemeinsamer wissenschaftlicher Text als PDF in Moodle (bis **So, 20.12.2026, 23:59**) + Repository-Link (nur Commits vor dem Abgabezeitpunkt zählen; Repository für `hwr-rahnl` / `e_rahnl@doz.hwr-berlin.de` freigeben)
- **Umfang:** Mindestens **1.800 Wörter** bei 3 Personen (kombiniertes Projekt Web & API) → **Ist-Stand: 2.345 Wörter** Fließtext
- **Pflicht:** Quellenverweise (wissenschaftlich / offizielle Dokumentationen, einheitlich zitiert), Beschreibung des Projekts, des Frontend-Frameworks und der API-Technologie
- **Verboten / Optional:** **Kein Abstract** · Einleitung und Fazit sind optional
- **Autoren-Aufteilung:** Anes Rebahi, Friedrich Graetz, Amir Al-Yusufi (~600–650 Wörter pro Person als Richtwert)

---

## Gliederung mit Prüfungs-Mapping

### 1. Anwendung & Problemstellung — *Leistungsmerkmal Web #8 & API #8*
- Welches konkrete Problem löst **SchulKompass** (Sekundarstufe I, Klassen 7a–10c) und für welche Zielgruppe (Lehrkräfte, Sekretariate, Schulleitungen)?
- **Warum als Web-App (SPA) geeignet?** (plattformunabhängig, kein Installationsaufwand, direkte Reaktivität im Browser, Offline-/Local-Storage-Nutzung)
- **Warum als Serveranwendung mit Web-API geeignet?** (zentrale Datenhaltung, Mehrbenutzer-/Geräte-Synchronisation, Authentifizierung, serverseitiges Filtern & Paginieren)

### 2. Frontend-Framework — *Leistungsmerkmal Web #7*
- Gewähltes Framework: **Vue 3 (Version 3.5.47)** (Composition API mit `<script setup>`) + **Vue Router (Version 5.7.1)** + **Vite (Version 8.4.3)**
- **Begründung der Wahl** (Zeitrahmen 11 Tage, Standard-HTML/CSS/JS ohne JSX-Zwang, abgestimmtes Ökosystem; `[KONKRETISIEREN: Vorkenntnisse der drei Gruppenmitglieder]`)
- **Kernaspekte des Frameworks** (Single-File Components `.vue`, Proxy-Reaktivität `ref`/`reactive`/`computed`/`watch`, Client-seitiges Routing inkl. `authGuard` & `scrollBehavior`, Build-Pipeline zu HTML/CSS/JS inkl. `.wasm`-Asset-Import)

### 3. API-Technologie & Backend-Framework — *Leistungsmerkmal API #7*
- Gewählte Schnittstellentechnologie: **REST (HTTP/JSON, mindestens Richardson Maturity Model Level 2, 9 Contract-Endpoints)**
- Backend-Stack: **Node.js + Express (Version 5.3.0) + `better-sqlite3` (Version 13.2.0)** (Prototyp mit direkten SQL-Abfragen in `Datenbank/server.js` gegen `Klassenbuch.db`; `[KONKRETISIEREN: finale Umsetzung im Ordner backend/, Datenbankschema, Passwort-Hashing & Token-Verfahren]`)
- **Begründung der Wahl** (Ressourcenstruktur, einheitliche Sprache im Mono-Repo, direkte JSON-Verarbeitung, REST-Prinzipien nach Fielding 2000 & RFC 9110)
- **Kernaspekte der API-Technologie** (Ressourcen-/Endpoint-Design, HTTP-Verben & Statuscodes, RMM Level 2 / `[KONKRETISIEREN: RMM Level 3 / HATEOAS]`, Bearer-Authentifizierung, Pagination & 3-Feld-Filter, `/api/students/stats` vor `/:id`)

### 4. Umsetzung & Architektur — *Basismerkmal Projektbeschreibung*
- Gesamtarchitektur im Mono-Repo (`frontend/` ↔ HTTP-API inkl. CORS für Port 5173/3000 ↔ `backend/` ↔ Datenbank; `Datenbank/` & `docs/`)
- Zusammenspiel der **12 Unterseiten (+ 404)** mit **allen 9 API-Endpoints** (100 %-Abdeckung laut Contract-Matrix & `liveContract.spec.js`; `[KONKRETISIEREN: Status der finalen E2E-Anbindung in backend/]`)
- Datenmodell: 18 Mock-Schüler (Jahrgänge 2010–2013) samt **12 Verlaufseinträgen bei 10 Schülern** (`VITE_USE_MOCK`-Schalter)
- Formulare mit > 3 Feldern: `StudentFormView.vue` (5 Felder) und `RegisterView.vue` (5 Felder)
- Client-Storage-CRUD: `localStorage` (`schulkompass.notes`, `schulkompass.auth`, `schulkompass.theme`)
- WebAssembly (`stats.wat` im WAT-Format → `stats.wasm`, 554 Bytes: Klassenverteilung & Anwesenheitsquote mit JS-Fallback) + Fehlzeiten- und Terminkalender (`AbsenceCalendar.vue`, `CalendarDayPanel.vue`)
- Qualitätssicherung: WCAG 2.1 AA, ARIA (`aria-live`), JSDoc, Oxlint/ESLint/Prettier, **Frontend-Tests: 21 Testdateien, 91 Tests, 98,41 % Line-Coverage** (`96,52 %` Statements, `90,86 %` Branches, `98,36 %` Functions) mit Vitest 5.1.2, `@vue/test-utils` 2.6.0, `@vitest/coverage-v8` 5.1.2, `jsdom` 31.3.0; `[KONKRETISIEREN: Backend-Tests & Line-Coverage]`

### 5. Abschließende Bewertung & Ausblick — *Begeisterungsmerkmal Folien 14 & 19*

#### 5.1 Bewertung des Frontend-Frameworks — *Folie 14*
- Gute Wahl für den Anwendungsfall (formular-/tabellenlastige Verwaltungs-SPA in 11 Tagen)
- Hilfestellungen (Vue Router `authGuard`/`scrollBehavior`, Vite HMR, Vue DevTools, `<Transition>`/`<TransitionGroup>`) vs. konkrete Hindernisse (`requestSeq` gegen Race-Conditions, WCAG-2.1-AA-Kontraste, `clip-path: inset(50%)`, `data:`-URL bei `instantiateStreaming`, früherer WASM-Overflow/Rundungsbug)
- Vergleich mit **React**, **Angular** und **Svelte**
- Ausblick: CSV-/PDF-Export, Offline-Fähigkeit (IndexedDB + Service Worker), rollenabhängige Ansichten

#### 5.2 Bewertung der Schnittstellentechnologie — *Folie 19*
- Gute Wahl für den Kernumfang (REST auf RMM Level 2, sprechende URIs, RFC-9110-Statuscodes)
- Hilfestellungen (`docs/requirements-matrix.md`, `VITE_USE_MOCK`) vs. Hindernisse (N+1-Abrufmuster in `listStudentCalendarData()` für den Kalender, Pfadkonkurrenz `/api/students/stats` vs. `/:id`; `[KONKRETISIEREN: weitere Backend-Erfahrungen zu CORS, Auth, SQLite, Tests]`)
- **Abweichende Architekturentscheidungen vs. GraphQL** (ein `/graphql`-Endpoint statt 9 URIs, Auflösung von N+1/Underfetching vs. Wegfall von HTTP-Statuscodes/Caching sowie höherer Aufwand durch Schema, Resolver & DataLoader)
- Ausblick: `GET /api/entries?from=...&to=...`, RMM Level 3 (HATEOAS), OAuth 2.0 / OpenID Connect (OIDC), OpenAPI-Spezifikation

### 6. Verzeichnisse & Erklärung *(zählen nicht zur Wortzahl)*
- Abkürzungsverzeichnis (23 Einträge, alle im Fließtext belegt)
- Literaturverzeichnis (Fielding 2000, RFC 9110, W3C WCAG 2.1, W3C WebAssembly 1.0)
- Internetquellenverzeichnis (Express, Fowler 2010, Angular, GraphQL, MDN, React, Svelte, Vite, Vitest, Vue.js, Vue Router)
- Ehrenwörtliche Erklärung inkl. KI-Hinweis (`[KONKRETISIEREN: KI-Verzeichnis ergänzen oder Satz streichen]`)

---

## Laufende Notizen (Stand: 20.12.2026)
- **Begründungen für die Tech-Wahl:**
  - *Frontend:* Vue 3 (`<script setup>`, `reactive`/`ref`/`computed`), Vue Router mit `requiresAuth`-Guard und Vite für schnelles HMR und optimierte Builds (inkl. `.wasm`-Asset-Bundling).
  - *API / Backend:* REST über HTTP/JSON (mind. RMM Level 2) mit Node.js, Express 5.3.0 und `better-sqlite3` 13.2.0 (Prototyp in `Datenbank/server.js`).
- **Hilfestellungen (Frontend / Backend):**
  - *Frontend:* Vue DevTools, Vitest 5.1.2 mit `@vue/test-utils` 2.6.0, `@vitest/coverage-v8` 5.1.2 und `jsdom` 31.3.0, Oxlint + ESLint + Prettier sowie Zero-Dependency-WebAssembly (`stats.wasm`, 554 Bytes).
- **Konkrete Hindernisse & gelöste Bugs (Frontend):**
  - Kontrastprobleme bei Links, Fehlertexten und Eingabefeld-Rahmen im Light-/Dark-Mode (behoben über WCAG-2.1-AA-Tokens inkl. ≥ 3:1 Non-Text-Contrast).
  - Veraltetes `clip: rect(...)` in `.sr-only` (ersetzt durch `clip-path: inset(50%)`).
  - Race-Conditions beim schnellen Filtern und Wechseln zwischen Edit-/Create-Routen (`requestSeq`).
  - `instantiateStreaming`-Fehler bei als `data:`-URL eingebetteter `.wasm`-Datei (Fallback auf `arrayBuffer()`).
  - Frühere Monte-Carlo-Anwesenheitsprognose: `i32`-Overflow- und `.5`-Rundungsabweichungen über `f64`-Akkumulation und `f64.floor(x + 0.5)` behoben; Feature am **20.12.2026** zugunsten des praxistauglicheren Fehlzeiten- und Terminkalenders (`AbsenceCalendar.vue`) entfernt.
  - Fehlerhafte Statuscode-Übersetzung bei 401-/Netzwerk-Fehlern im `formatApiError`-Helper.
- **Abweichende Architekturentscheidungen vs. Alternative (GraphQL):**
  - Statt 9 REST-URIs ein zentraler `/graphql`-Endpoint mit typisiertem Schema; kein N+1-Kalenderabruf mehr nötig, aber Verzicht auf direkte HTTP-Statuscodes/URI-Caching sowie höherer Implementierungsaufwand (Schema, Resolver, DataLoader).
- **Offene `[KONKRETISIEREN: ...]`-Platzhalter vor Abgabe (9 Stück im `.docx`; Studienbereich `Informatik` und Jahrgang `2025 / IT25A` sind bereits ausgefüllt):**
  1. Matrikelnummern der drei Gruppenmitglieder (Deckblatt)
  2. Ausbildungsbetriebe der drei Gruppenmitglieder (Deckblatt)
  3. Vorkenntnisse der drei Gruppenmitglieder mit Frontend-Frameworks (Kap. 2.1)
  4. Finale Bestätigung Backend-Framework, DB-Struktur, Passwort-Hashing & Token-Verfahren in `backend/` (Kap. 3.1)
  5. Angabe zu RMM Level 3 / HATEOAS im finalen Backend (Kap. 3.2)
  6. Status der End-to-End-Anbindung & eventueller Contract-Anpassungen (Kap. 4.1)
  7. Automatisierte Backend-Tests, Test-Framework & gemessene Line-Coverage (Kap. 4.2)
  8. Weitere Hilfestellungen/Hindernisse aus der Backend-Implementierung (Kap. 5.2)
  9. KI-Hinweis / KI-Verzeichnis in der ehrenwörtlichen Erklärung
- **Gesammelte Quellen (im `.docx` vollständig eingepflegt):**
  - Fielding, Roy Thomas (2000): *Architectural Styles and the Design of Network-based Software Architectures*
  - Fielding / Nottingham / Reschke (2022): *HTTP Semantics*, RFC 9110
  - W3C (2018): *Web Content Accessibility Guidelines (WCAG) 2.1*
  - W3C (2019): *WebAssembly Core Specification, Version 1.0*
  - Express: https://expressjs.com/ (Abruf: 2026-12-20)
  - Fowler, Martin (2010): *Richardson Maturity Model*: https://martinfowler.com/articles/richardsonMaturityModel.html (Abruf: 2026-12-20)
  - Angular: https://angular.dev/ (Abruf: 2026-12-20)
  - GraphQL Specification: https://spec.graphql.org/ (Abruf: 2026-12-20)
  - MDN WebAssembly: https://developer.mozilla.org/en-US/docs/Web/API/WebAssembly (Abruf: 2026-12-18)
  - React: https://react.dev/ (Abruf: 2026-12-20)
  - Svelte: https://svelte.dev/ (Abruf: 2026-12-20)
  - Vite: https://vite.dev/ (Abruf: 2026-12-18)
  - Vitest: https://vitest.dev/ (Abruf: 2026-12-18)
  - Vue.js: https://vuejs.org/ (Abruf: 2026-12-18)
  - Vue Router: https://router.vuejs.org/ (Abruf: 2026-12-18)
