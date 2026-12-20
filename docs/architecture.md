# Architektur-Dokumentation

> **Status:** Frontend und Backend vollständig umgesetzt (inkl. WebAssembly, Kalender, Docker-Deployment & Tests); offen: wissenschaftlicher Text und Registrierung der App auf der Deploy-Plattform  
> **Prüfungsbezug:** Begeisterungsmerkmal in *Webprogrammierung* (Folie 13) & *API-Entwicklung* (Folie 18)

---

## 1. Systemübersicht (Mono-Repo)

```text
+-----------------------+       HTTP / JSON       +-----------------------+       SQL / ORM       +-------------------+
|   frontend/ (SPA)     | <---------------------> |   backend/ (Web-API)  | <-------------------> |   Datenbank       |
|  - 15 Unterseiten     |   alle Endpoints        |  - 35+ Endpoints      |   Persistierung       |  - SQLite         |
|  - Client-Storage     |   Auth-Header/Token     |  - Auth/Registrierung |   aller Ressourcen    |                   |
+-----------------------+                         +-----------------------+                       +-------------------+
```

- **Frontend-Framework:** Vue 3 (Composition API) + Vue Router + Vite
- **Backend-Framework & API-Technologie:** Express 5 (Node.js, TypeScript) mit REST/JSON
- **Datenbank:** SQLite (`better-sqlite3`), Datei `data/schulkompass.db`

---

## 2. Verzeichnisstruktur

```text
/
├── frontend/                  # Single Page Application (Vue 3 + Vite)
│   ├── scripts/
│   │   └── build-wasm.mjs     # Zero-Dependency-Compiler & Selbsttest für stats.wasm
│   └── src/
│       ├── api/               # Zentraler HTTP-Client (client.js), Auth & Schüler-API inkl. Mock-Schalter
│       ├── assets/            # Design-Tokens (base.css) & globale UI-/Animations-Regeln (main.css)
│       ├── components/        # Wiederverwendbare UI-Komponenten (StatusBadge, LoadingSpinner, AppToast)
│       ├── router/            # SPA-Routing (15 Unterseiten + 404) & Auth-Guard
│       ├── storage/           # Client-Storage-CRUD (notes.js über localStorage)
│       ├── stores/            # Reaktive States für Auth, Theme & Toasts
│       ├── test/              # Vitest-Setup (WASM-Preload & jsdom-Helfer)
│       ├── utils/             # Zentrale Formatierungs- und Validierungs-Helfer (format.js)
│       ├── views/             # 15 View-Komponenten (für 15 Unterseiten + 404; Create/Edit geteilt)
│       └── wasm/              # WebAssembly-Modul (stats.wat, stats.wasm) & JS-Wrapper (statsWasm.js)
├── backend/                   # REST-API (Express 5 + SQLite, TypeScript ohne Build-Schritt)
│   ├── src/                   # app.ts (Setup, Fehler), db.ts (Schema), seed.ts (Demo-Daten), util.ts (Fehler, Passwort, Login-Prüfung), routes/ (auth, students, classes, lessons, calendar)
│   └── test/                  # node:test – API-Tests gegen In-Memory-SQLite
├── data/                      # SQLite-Datei schulkompass.db (nicht versioniert, wird beim Start angelegt)
├── docs/                      # Architektur, Code-Style, Anforderungen, wissenschaftlicher Text
└── .github/                   # Pull-Request-Vorlage
```

---

## 3. Datenmodell

| Entität | Felder & Typen | Beziehungen | Persistenz |
|---|---|---|---|
| `User` | `id, name, email, subject, role (Lehrer/Sekretariat/Schueler), student_id?, password_hash` | `1:n` zu `Session`, `Lesson` (Lehrkraft); Schülerkonto → `Student` | SQLite `users` |
| `Class` | `id, name` (z. B. `10a`) | `1:n` zu `Student`, `Lesson` | SQLite `classes` |
| `Student` (Hauptressource) | `id, name, class_id, birthdate, email, status (anwesend/krank/entschuldigt/unentschuldigt)` | `n:1` zu `Class`, `1:n` zu `StudentEntry`, `Attendance` | SQLite `students` |
| `StudentEntry` (Nebenressource) | `id, type (Fehlzeit/Note/Bemerkung), date, note` | `n:1` zu `Student` (CASCADE) | SQLite `entries` |
| `Lesson` (Klassenbuch-Eintrag) | `id, class_id, teacher_id, subject, date, period (1–10), topic, homework` | `n:1` zu `Class`, `1:n` zu `Attendance` | SQLite `lessons` |
| `Attendance` | `lesson_id, student_id, status, note` (PK = Stunde + Schüler) | `n:1` zu `Lesson` und `Student` (CASCADE) | SQLite `attendance` |
| `LocalNote` (Client-Notiz) | `id, title, category, content, updatedAt` | – (lokal pro Browser) | `localStorage` (`schulkompass.notes`) |

---

## 4. Querschnittskonzepte (Prüfungskriterien)

### 4.1 Authentifizierung & Registrierung
- **Frontend:** Bearer-Token-Transport über `Authorization: Bearer <token>` in `api/client.js`, Session-Persistenz in `localStorage` (`schulkompass.auth`), Routenschutz über `authGuard` (`requiresAuth`).
- **Registrierung (Backend):** `POST /api/auth/register` legt ein Lehrerkonto an (Pflicht: Name, E-Mail, Passwort; keine Format- oder Längenprüfung). Passwörter werden mit scrypt (Salt) gehasht. Statuscodes `201` / `409` / `400`.
- **Authentifizierung (Backend):** `POST /api/auth/login` liefert ein zufälliges Bearer-Token (Tabelle `sessions`). Schreibende Endpoints verlangen ein gültiges Token (`401` sonst); lesende sind öffentlich, der Kalender verlangt Login. Eine Rollenprüfung gibt es nur im Kalender (Schüler sehen nur Eigenes).

### 4.2 REST-Reifegrad (Richardson Maturity Model) & Fehlerformat
- **Ziel-Level:** Mindestens Level 2 (Ressourcen-URIs, korrekte HTTP-Methoden `GET`/`POST`/`PUT`/`PATCH`/`DELETE`, semantische Statuscodes); optional Level 3 (HATEOAS-`_links` im Response).
- **Einheitliches Fehlerformat:**
  ```json
  { "error": { "message": "Beschreibung des Fehlers" } }
  ```

### 4.3 Pagination & komplexer Filter (min. 3 Eigenschaften)
- **Pagination:** Query-Parameter `?page=1&limit=5` (Standard im Client-Mock `limit=10`) mit Metadaten (`items`, `total`, `page`, `limit`, `totalPages`).
- **Filter:** 3 kombinierbare Filter-Eigenschaften auf `/api/students` (`?name=...&class=...&status=...`).

### 4.4 Client-seitige Persistenz (CRUD)
- **Technologie:** `localStorage` (Browser-Storage).
- **Anwendungsfall:** Vollständiges CRUD für lokale Lehrer-Notizen auf `/saved` (Schlüssel `schulkompass.notes`) sowie Speicherung der Dark-Mode-Einstellung (`schulkompass.theme`) und der Client-Session (`schulkompass.auth`).

### 4.5 WebAssembly-Berechnungen (`frontend/src/wasm/`)
- **Modul:** Eigenes WebAssembly-MVP-Modul (`stats.wat` → `stats.wasm`, kompiliert & validiert über `frontend/scripts/build-wasm.mjs`) ohne externe Build-Abhängigkeiten.
- **Ausgelagerte Berechnungen:**
  - `computeAttendancePermille`: Gerundete Anwesenheitsquote in Promille.
  - `computeClassStats`: Mittelwert, Standardabweichung (`f64.sqrt`), Minimum, Maximum und Gini-Ungleichverteilung (kaufmännisch gerundet über `f64.floor(x + 0.5)`) über das lineare WASM-Memory.
  - ⚠ `simulateAttendanceRisk` (Monte-Carlo) steckt noch im Binary/in `stats.wat`, wird aber von der Anwendung **nicht mehr genutzt**; die Prognose wurde durch den Kalender ersetzt (siehe 4.7).
- **Fallback:** Bei deaktiviertem oder nicht ladbarem WebAssembly greift `statsWasm.js` automatisch auf eine funktionsgleiche JavaScript-Implementierung mit exakter Ergebnisparität zurück.

### 4.6 Designsystem, Animationen & Barrierefreiheit
- **Designsystem:** Zentrale, W3C-standardkonforme CSS-Custom-Properties für Light- und Dark-Mode in `base.css` inkl. `color-scheme`-Unterstützung für native Formularelemente.
- **Animationen:** Vue `<Transition>`/`<TransitionGroup>` für Seitenwechsel, Listen und Toasts sowie CSS-Keyframes (`fadeSlideUp`, `growBar`, `spin`) mit `@media (prefers-reduced-motion: reduce)`.
- **Barrierefreiheit:** WCAG-2.1-AA-Kontrastvariablen (Text ≥ 4,5:1, Rahmen & Fokus ≥ 3,0:1), Skip-Link (`#main-content`), sichtbarer Fokus (`:focus-visible`), `aria-live`-Statusmeldungen, `<th scope="col">`, Escape-Steuerung und responsives Layout inkl. mobilem Navigationsmenü.

### 4.7 Kalender (Fehltage, Elternsprechtage, Klassentermine)
- **Bibliothek:** [vanilla-calendar-pro](https://github.com/uvarov-frontend/vanilla-calendar-pro) (keine Abhängigkeiten, ca. 22 kB gzip, nur auf der Kalenderseite per Lazy-Loading geladen, eingebauter Dark-/Light-Modus und deutsche Lokalisierung). Die Bibliothek zeichnet nur das Monatsraster; Punkte (Fehltag rot, Elternsprechtag blau, Klassentermin orange) und die Tagesliste rendert `CalendarView.vue`.
- **Daten:** `GET /api/calendar` fasst die Anwesenheit aus den Klassenbuch-Stunden (pro Schüler und Tag), manuelle Fehlzeit-Einträge und Termine (`appointments`) zusammen.
- **Sichtbarkeit nach Rolle:** Lehrer/Sekretariat sehen alle Klassen und filtern nach Klasse/Schüler. Schülerkonten (`users.student_id`) sehen ausschließlich eigene Fehltage, eigene Elternsprechtage und die Klassentermine der eigenen Klasse; fremde Filter (`classId`, `studentId`) werden serverseitig ignoriert. Termine anlegen und löschen darf jeder angemeldete Benutzer per API; die Oberfläche zeigt die Funktion nur Lehrkräften.
- **Barrierefreiheit:** Tage mit Einträgen erhalten ein sprechendes `aria-label` (z. B. „11.12.2026: 2 Fehltage“); zusätzlich listet eine Monatstabelle alle Einträge.

---

## 5. Architekturentscheidungen (ADR-Log)

| Nr. | Entscheidung | Begründung | Verworfene Alternative(n) |
|---|---|---|---|
| ADR-01 | Mono-Repo (`frontend/` + `backend/`) | Gemeinsame Versionierung, einheitlicher Abgabe-Commit | Zwei getrennte Repositories |
| ADR-02 | Vue 3 + Vite + Vue Router (SPA) | Schnelle Entwicklung, reaktive Komponenten, integriertes Routing inkl. Auth-Guards | React / reines Vanilla-JS |
| ADR-03 | REST/JSON mit Express 5 und TypeScript (Node führt `.ts` direkt aus, Typprüfung per `tsc --noEmit`) | Alle kennen Node/npm, keine Build-Kette, Typsicherheit bei Request-/Response-Daten | Spring Boot (Overhead), NestJS (zu viel Framework für die Zeit), GraphQL |
| ADR-04 | SQLite via `better-sqlite3`, Schema in `db.ts`, Demo-Daten in `seed.ts` | Keine Installation, eine Datei (Docker-Volume), synchrone API vereinfacht den Code; alle Ressourcen werden persistiert | PostgreSQL (zusätzlicher Container), In-Memory-Daten |
| ADR-05 | Eigenes MVP-WebAssembly (`stats.wat`/`stats.wasm`) | Zero-Dependency-Integration in Vite & Vitest, echte Auslagerung der Klassenstatistik | Rust/Emscripten-Toolchain mit schwerem Build-Setup; reine JS-Berechnung |
| ADR-06 | Zentraler `fetch`-Client mit `VITE_USE_MOCK`-Schalter | Nahtloser Wechsel zwischen lokalen Mock-Daten und echtem Backend bei einheitlicher Fehlerübersetzung (`ApiError`) | Verteilte `fetch`-Aufrufe in den Views |
| ADR-07 | Ein Container: Express liefert API (`/api`) und das gebaute Vue-Frontend (SPA-Fallback) auf Port 3000; SQLite im Volume `/data` | Passt zur IT25A-Plattform (1 Dockerfile + `app.it25a.yml`), gleiche Origin ohne CORS, kein nginx/Compose nötig | 2 Container mit nginx-Reverse-Proxy (mehr Konfiguration, kein Mehrwert bei dieser Größe) |
| ADR-08 | Kalender mit `vanilla-calendar-pro` statt `vue-cal`/FullCalendar | Aktiv gepflegt, 0 Abhängigkeiten, klein (Lazy-Chunk ca. 22 kB gzip), Dark-Mode eingebaut; `vue-cal` v4 ist eingestellt, v5 nur Release Candidate | `vue-cal`, FullCalendar (schwer), Schedule-X (Temporal-Polyfill) |
