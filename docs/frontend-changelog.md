# Frontend-Änderungsprotokoll

## 2026-12-16 – Restliche Unterseiten (Start, Statistik, Info, Impressum)

Ziel: Die 4 verbleibenden Platzhalter-Routen aus `docs/requirements-matrix.md` durch echte Seiten ersetzen.

| Datei | Änderung |
|---|---|
| `frontend/src/views/HomeView.vue` | **Neu.** Dashboard (`/`): Kennzahlen (Schüler gesamt, aktuell abwesend), 5 zuletzt angelegte Schüler, Schnellzugriff-Links. Nutzt `listStudents` (GET /students). |
| `frontend/src/views/StatsView.vue` | **Neu.** Statistik (`/stats`): Balkendiagramm Schüler pro Klasse (reines CSS) und Tabelle je Anwesenheitsstatus. Nutzt `listStudents`. |
| `frontend/src/views/AboutView.vue` | **Neu.** Info (`/about`): Projektbeschreibung, Funktionen, API-Status (online/offline) per Testabfrage. |
| `frontend/src/views/ImprintView.vue` | **Neu.** Impressum (`/imprint`): statischer Text. |
| `frontend/src/router/index.js` | Platzhalter-Import entfernt, 4 Routen zeigen auf die neuen Views. |
| `frontend/src/views/__tests__/InfoViews.spec.js` | **Neu.** Tests für alle 4 Views. |

Hinweise:
- `PlaceholderView.vue` wird nicht mehr verwendet und kann gelöscht werden.
- Stats und Home laden aktuell mit `limit: 1000`. Sobald das Backend läuft, wäre ein eigener Stats-Endpoint sauberer.
- Beim Wechsel von Mocks auf das echte Backend muss `USE_MOCK = false` in `api/students.js` gesetzt werden.

## 2026-12-16 – Umbenennung zu SchulKompass & neue Anwesenheitswerte

- **Projektname:** „Klassenbuch“ wurde zu **SchulKompass** (Titel, Texte, `localStorage`-Schlüssel `schulkompass.*`, Demo-Passwort `schulkompass123`, README inkl. Kurzbeschreibung). „Klassenbuch-Einträge“ heißen jetzt „Schüler-Einträge“.
- **Zielgruppe:** Die Anwendung ist auf die Sekundarstufe I (Klassen 7 bis 10) ausgerichtet.
- **Anwesenheit:** `STUDENT_STATUSES` in `api/students.js` ist jetzt `anwesend`, `krank`, `entschuldigt`, `unentschuldigt` (vorher `anwesend`, `beurlaubt`, `abwesend`). Das Feld heißt in der UI „Anwesenheit (heute)“. Mock-Daten, Formular, Filter, Detailseite, Startseite („heute nicht anwesend“) und Statistik wurden angepasst.
- **Contract-Hinweis fürs Backend:** Das Feld `status` akzeptiert genau diese vier Werte.

## 2026-12-16 – Stats-Endpoint (#9) & ausgefüllte Contract-Matrix

- **Neu:** `getStudentStats()` in `api/students.js` (`GET /students/stats`, Mock). `HomeView` und `StatsView` nutzen jetzt diesen Endpoint statt alle Schüler mit `limit: 1000` zu laden und im Frontend zu zählen.
- **Contract:** `docs/requirements-matrix.md` ist vollständig ausgefüllt (9 Endpoints inkl. Pfade, Bodys, Statuscodes, Wertebereiche; 12 Routen mit Endpoint-Zuordnung und Formularen). Das Backend muss `GET /students/stats` vor `GET /students/:id` registrieren.
- **Tests:** Neuer API-Test für `getStudentStats` (31 Tests gesamt).

## 2026-12-16 – Barrierefreiheit & Responsive Design (Branch `feat/frontend-a11y-responsive`)

- **Kontrast (WCAG AA):** Neue Farbvariablen in `assets/main.css` (`--color-link`, `--color-error`, `--color-success`, `--color-focus`) für Light- und Dark-Mode. Das helle Grün der Links (zu geringer Kontrast auf Weiß) und das Rot der Fehlertexte (zu geringer Kontrast im Dark-Mode) wurden ersetzt. Alle Views nutzen die Variablen statt fester Hex-Werte.
- **Tastatur:** Sichtbarer Fokus (`:focus-visible`), Skip-Link „Zum Inhalt springen“ in `App.vue`, Links sind unterstrichen (nicht nur farblich erkennbar), aktive Navigation fett (`aria-current`).
- **Screenreader:** Ladezustände mit `role="status"`, Fehlermeldungen mit `role="alert"`, Tabellen mit `<caption class="sr-only">`.
- **Responsive:** Weniger Seitenrand und scrollbare Tabellen unter 640 px, umbrechende Filter und Pagination, Eingabefelder überschreiten die Breite nicht.

## 2026-12-16 – Mock-Schalter, realistische Mock-Daten, Tests & README-Feinschliff

- **Zentraler Mock-Schalter:** `USE_MOCK` wird jetzt zentral aus `import.meta.env.VITE_USE_MOCK !== 'false'` in `api/client.js` exportiert und von `api/auth.js` sowie `api/students.js` genutzt. `frontend/.env.example` dokumentiert `VITE_API_BASE_URL` und `VITE_USE_MOCK`.
- **Mock-Daten Sekundarstufe I:** Prominente Namen in `api/students.js` durch neutrale Schülernamen ersetzt und Geburtsdaten an die Klassen 7–10 (Jahrgänge 2010–2013) angepasst.
- **Bereinigung:** Unbenutzte `PlaceholderView.vue` entfernt; veraltete Begriffe in `docs/requirements-matrix.md` (`Schüler-Einträge`), `.github/pull_request_template.md` (`/students`), `docs/code-style.md` und `docs/architecture.md` (nur Frontend-Teile) aktualisiert.
- **README:** Funktionsumfang, Build-/Lint-Befehle, Hinweis auf Mock-Modus (`frontend/.env.example`), Demo-Login und Link auf dieses Protokoll ergänzt (Backend-`_TODO_`s unverändert).
- **Tests:** Tests für Pagination, alle 3 Filter und Löschen (`StudentListView.spec.js`), `localStorage`-Initialisierung/Fehlerbehandlung (`auth.spec.js`), Router-Auth-Guard (`router.spec.js`) und Skip-Link/Navigation (`App.spec.js`) ergänzt.

## 2026-12-17 – WebAssembly-Analyse, Designsystem, Komponenten, API-Hardening & Test-Ausbau

- **WebAssembly (`frontend/src/wasm/` & `frontend/scripts/build-wasm.mjs`):**
  - Eigenes WebAssembly-MVP-Modul (`stats.wat` → `stats.wasm`) inkl. Zero-Dependency-Compiler und Selbsttest erstellt (`computeAttendancePermille`, `computeClassStats`, `simulateAttendanceRisk`).
  - `statsWasm.js` integriert die Berechnungen (Klassenverteilung, Standardabweichung, Gini-Balance-Score, Monte-Carlo-Anwesenheitsprognose inkl. 95-%-Perzentil) samt JS-Fallback in `StatsView.vue`.
- **API-Layer, Stores & Router:**
  - `client.js`: JSON-Fehlerpayload-Parsing (`error.code`, `error.details`), `204`/leere Antworten und zentrale `formatApiError`-Übersetzung; konsistentes `ApiError`-Werfen (401/404/409) in `auth.js` und `students.js`; Leerzeichen-Trimming und `totalPages` in `listStudents`.
  - `stores/theme.js` & `stores/toast.js`: Zentrales Theme-Management (synchron zwischen Header-Toggle und `ProfileView`) sowie reaktives Toast-System (`AppToast.vue`).
  - Sichere `localStorage`-Zugriffe in `stores/auth.js` und `storage/notes.js`; `authGuard`-Export und `scrollBehavior` in `router/index.js`.
- **Designsystem, Standards & UI-Komponenten:**
  - `base.css` & `main.css`: Vollständige Light-/Dark-Mode-Design-Tokens mit `color-scheme`, Entfernung des veralteten `clip: rect(...)` (ersetzt durch `clip-path: inset(50%)`), Entfernung von `font-weight: normal` aus dem `*`-Reset, Seiten-/Listen-Animationen inkl. `prefers-reduced-motion`.
  - Neue Komponenten: `StatusBadge.vue`, `LoadingSpinner.vue`, `AppToast.vue`.
  - `App.vue` & alle 12 Views (13 Routen) aufgewertet (SVG-Kompass-Logo, mobiles Navigationsmenü, globaler Theme-Toggle, `id="main-content"` auf allen `<main>`-Elementen, `<th scope="col">`, `<label for="...">`, Zukunfts-Geburtsdatum-Prüfung, Kategorie-Filter in `SavedNotesView`, Demo-Daten-Button in `LoginView`, Race-Condition-Schutz in `StudentListView`).
- **Tests & Dokumentation:**
  - Neue Test-Suites für `statsWasm`, `theme`, `toast` und `auth`-API sowie Ausbau bestehender Tests (60 Tests in 16 Dateien, > 90 % Line-Coverage).
  - `README.md`, `docs/requirements-matrix.md`, `docs/architecture.md`, `docs/code-style.md`, `docs/vorbereitung.md` und `docs/wissenschaftlicher-text-gliederung.md` für das Frontend vervollständigt (Backend-`_TODO_`s unverändert).

## 2026-12-18 – Feinschliff: WASM-Parität, WCAG 2.1 AA, W3C-Standards & Live-Contract-Tests

- **WebAssembly (`stats.wat`, `build-wasm.mjs`, `stats.wasm`, `statsWasm.js`):**
  - `i32`-Overflow-Schutz in `simulateAttendanceRisk` über `f64`-Akkumulation (`totalAbsent`) und bitgenaue `.5`-Rundungsparität zwischen WASM und JS (`f64.floor(x + 0.5)`).
  - Robusteres `loadStatsWasm()` mit Fallback von `instantiateStreaming` auf `arrayBuffer()` (auch bei inlined `data:`-URLs im Vite-Build).
- **Gemeinsame Helfer (`utils/format.js`) & API-/Router-Hardening:**
  - Zeitzonen-sicheres `getLocalTodayIso`, `formatDateDe`, `formatTimestampDe`, `formatDecimalDe`, `isValidEmail` und `getInitials` zentralisiert.
  - `client.js`: Trailing-Slash-Bereinigung bei `VITE_API_BASE_URL`, `Accept: application/json`, Status `205`, `422`/`>=500` und Übersetzung englischer `fetch`-Netzwerkfehler.
  - `students.js` & `auth.js`: `encodeURIComponent` für `:id`-Pfade, sichere Pagination-Defaults, 404 bei fehlendem `deleteStudent`-Mock und geklonte Mock-Rückgaben.
  - `main.js` & `router/index.js`: Frühe Theme-Initialisierung (`initTheme()`) und Erhalt der Browser-Scrollposition (`savedPosition`).
- **W3C-Validität, WCAG 2.1 AA & Barrierefreiheit:**
  - CSS-Tokens in `base.css` zentralisiert, `--color-border-strong` auf ≥ 3:1 Non-Text-Contrast angehoben, Vendor-Präfixe und ungenutzte Aliase entfernt.
  - `App.vue` & `AppToast.vue`: Escape-Schließen des mobilen Menüs, semantische `<nav>` im Footer, `role="region"` + dynamisches `role="alert"`/`"status"` in Toasts.
  - Alle Views: W3C-konforme Section-Überschriften, einheitliche deutsche Datums-/Zahlenformate, Race-Condition-Schutz in `StudentDetailView` & `StudentFormView`, Doppelklick-Schutz beim Löschen.
- **Tooling, Tests & Doku:**
  - `vitest.config.js` auf Quellcode-Coverage (`src/**/*.{js,vue}`) eingestellt; `package.json` um `format:check` erweitert und `build-wasm.mjs` formatiert.
  - Neue Test-Suites für `utils/format`, UI-Komponenten (`AppToast`, `StatusBadge`, `LoadingSpinner`) und alle 9 Live-API-Endpoints (`liveContract.spec.js`); bestehende Suites und Dokumentation vollständig abgeglichen.
