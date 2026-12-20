# Architektur-Dokumentation

> **Status:** Frontend und Backend vollständig umgesetzt (Kalender, Docker-Deployment, Tests); offen: Registrierung der App auf der Deploy-Plattform

---

## 1. Systemübersicht (Mono-Repo)

```text
+-----------------------+      HTTP / JSON      +-----------------------+      SQL       +-----------------+
|   frontend/ (SPA)     | <-------------------> |   backend/ (Web-API)  | <------------> |  SQLite-Datei   |
|  - 13 Unterseiten     |   Bearer-Token        |  - 21 Endpoints       |   better-      |  schulkompass.db|
|  - localStorage       |                       |  - Auth, Kalender     |   sqlite3      |                 |
+-----------------------+                       +-----------------------+                +-----------------+
```

- **Frontend:** Vue 3 (Composition API) + Vue Router + Vite
- **Backend:** Express 5 (Node.js, TypeScript) mit REST/JSON
- **Datenbank:** SQLite (`better-sqlite3`), Datei `data/schulkompass.db` (im Container `/data/schulkompass.db`)

---

## 2. Verzeichnisstruktur

```text
/
├── frontend/                  # Single Page Application (Vue 3 + Vite)
│   └── src/
│       ├── api/               # HTTP-Client (client.js) und je Ressource ein Modul (students, classes, lessons, calendar, auth, health)
│       ├── assets/            # Design-Tokens (base.css) und globale Regeln (main.css)
│       ├── components/        # AbsenceCalendar, CalendarDayPanel, StatusBadge, LoadingSpinner, AppToast
│       ├── router/            # 13 Unterseiten + 404, Auth-Guard
│       ├── storage/           # localStorage-CRUD (notes.js)
│       ├── stores/            # Reaktive States für Auth, Theme, Toasts
│       ├── test/              # Vitest-Setup und Test-Fixtures
│       ├── utils/             # format.js (Formatierung, Validierung), calendar.js (Monatsraster, Kategorien)
│       └── views/             # View-Komponenten (Startseite = Kalender)
├── backend/                   # REST-API (Express 5 + SQLite, TypeScript ohne Build-Schritt)
│   ├── src/                   # app.ts, db.ts (Schema), seed.ts (Demo-Daten), util.ts, server.ts, routes/ (auth, students, classes, lessons, calendar)
│   └── test/                  # node:test – API-Tests gegen In-Memory-SQLite
├── data/                      # SQLite-Datei (nicht versioniert, wird beim Start angelegt)
├── docs/                      # Architektur, Code-Style, Anforderungen, wissenschaftlicher Text
├── Dockerfile, app.it25a.yml  # Deployment (ein Container)
└── .github/                   # Pull-Request-Vorlage, Deploy-Workflow
```

---

## 3. Datenmodell

| Entität | Felder & Typen | Beziehungen | Tabelle |
|---|---|---|---|
| `User` | `id, name, email, subject, role (Lehrer/Sekretariat/Schueler), student_id?, password_hash` | `1:n` zu `Session`, `Lesson`; Schülerkonto → `Student` | `users` |
| `Session` | `token, user_id` | `n:1` zu `User` | `sessions` |
| `Class` | `id, name` (z. B. `10a`) | `1:n` zu `Student`, `Lesson`, `Appointment` | `classes` |
| `Student` | `id, name, class_id, birthdate, email, status` | `n:1` zu `Class`, `1:n` zu `Entry`, `Attendance` | `students` |
| `Entry` | `id, student_id, type (Fehlzeit/Note/Bemerkung), date, note` | `n:1` zu `Student` (CASCADE) | `entries` |
| `Lesson` (Klassenbuch-Eintrag) | `id, class_id, teacher_id, subject, date, period, topic, homework` | `n:1` zu `Class`, `1:n` zu `Attendance` | `lessons` |
| `Attendance` | `lesson_id, student_id, status, note` | `n:1` zu `Lesson` und `Student` (CASCADE) | `attendance` |
| `Appointment` | `id, class_id, student_id?, date, start_time, end_time, title, note` | `n:1` zu `Class`, optional `Student` | `appointments` |
| `LocalNote` | `id, title, category, content, updatedAt` | – (lokal pro Browser) | `localStorage` (`schulkompass.notes`) |

---

## 4. Querschnittskonzepte

### 4.1 Authentifizierung & Registrierung
- **Registrierung:** `POST /api/auth/register` legt ein Lehrerkonto an. Passwörter werden mit scrypt (Salt) gehasht. Statuscodes `201` / `409` / `400`.
- **Login:** `POST /api/auth/login` liefert ein zufälliges Bearer-Token (Tabelle `sessions`). Schreibende Endpoints verlangen es (`401` sonst); lesende sind öffentlich, der Kalender verlangt Login.
- **Frontend:** Token in `localStorage` (`schulkompass.auth`), Header `Authorization: Bearer <token>` in `api/client.js`, Routenschutz über `authGuard` (`requiresAuth`). Nach Login/Registrierung geht es zur Startseite (Kalender); Redirect-Ziele von außen werden blockiert.
- **Rollen:** Nur im Kalender serverseitig relevant (Schüler sehen nur Eigenes); die Oberfläche blendet Bearbeiten-Funktionen für Schüler aus.

### 4.2 REST-Reifegrad & Fehlerformat
- **Level 2** des Richardson Maturity Models: Ressourcen-URIs, korrekte Methoden (`GET`/`POST`/`PUT`/`DELETE`), semantische Statuscodes; kein HATEOAS.
- **Fehlerformat:** `{ "error": { "message": "Beschreibung des Fehlers" } }`.

### 4.3 Pagination & Filter
- **Pagination:** `?page=1&limit=5` mit Metadaten (`items`, `total`, `page`, `limit`, `totalPages`).
- **Filter:** 3 kombinierbare Eigenschaften auf `/api/students` (`name`, `class`, `status`).

### 4.4 Client-seitige Persistenz (CRUD)
`localStorage`: Notizen-CRUD auf `/saved` (`schulkompass.notes`), Theme (`schulkompass.theme`) und Session (`schulkompass.auth`).

### 4.5 Kalender (Startseite)
- **Umsetzung:** Eigene Komponenten ohne Bibliothek: `AbsenceCalendar.vue` (Monatsraster, Kennzahlen-Pills, Filter, Chips, Tastaturnavigation) und `CalendarDayPanel.vue` (Tagesliste, Terminformular); Hilfsfunktionen in `utils/calendar.js`.
- **Kategorien/Farben:** Krank, Fehlzeit (entschuldigt/unentschuldigt), Klassentermin, Elternsprechtag (CSS-Variablen `--cal-*` in `base.css`, Light/Dark).
- **Daten:** `GET /api/calendar` fasst Anwesenheit aus den Klassenbuch-Stunden (pro Schüler und Tag), Fehlzeit-Einträge und Termine zusammen; das Frontend lädt den sichtbaren Monatsraster.
- **Sichtbarkeit:** Lehrer/Sekretariat sehen alle Klassen (Filter Klasse/Schüler serverseitig). Schüler sehen nur eigene Fehltage, eigene Elternsprechtage und Klassentermine ihrer Klasse; fremde Filter werden serverseitig ignoriert. Gäste sehen eine Anmelde-Aufforderung.
- **Barrierefreiheit:** Tageszellen mit sprechendem `aria-label`, Pfeiltasten/Bild auf/ab zur Navigation, Pills als `aria-pressed`-Schalter.

### 4.6 Designsystem & Barrierefreiheit
CSS-Custom-Properties für Light-/Dark-Mode in `base.css` (`color-scheme`), WCAG-2.1-AA-Kontraste, Skip-Link, sichtbarer Fokus (`:focus-visible`), `aria-live`-Statusmeldungen, `prefers-reduced-motion`, responsives Layout mit mobilem Menü.

### 4.7 Tests
- **Backend:** 12 API-Tests (`node:test`, In-Memory-SQLite, ca. 97 % Line-Coverage).
- **Frontend:** 78 Tests in 19 Dateien (Vitest + Vue Test Utils, ca. 96 % Line-Coverage); die API-Module werden in Views-Tests gemockt, `endpoints.spec.js` prüft Pfade, Methoden und Auth-Header aller Endpoints.

---

## 5. Architekturentscheidungen (ADR-Log)

| Nr. | Entscheidung | Begründung | Verworfene Alternative(n) |
|---|---|---|---|
| ADR-01 | Mono-Repo (`frontend/` + `backend/`) | Gemeinsame Versionierung, ein Abgabe-Commit | Zwei Repositories |
| ADR-02 | Vue 3 + Vite + Vue Router | Schneller Einstieg, reaktive Komponenten, integriertes Routing mit Guards | React, Vanilla-JS |
| ADR-03 | REST/JSON mit Express 5 und TypeScript (Node führt `.ts` direkt aus, Typprüfung per `tsc --noEmit`) | Alle kennen Node/npm, keine Build-Kette | Spring Boot, NestJS, GraphQL |
| ADR-04 | SQLite via `better-sqlite3`, Schema in `db.ts`, Demo-Daten in `seed.ts` | Keine Installation, eine Datei (Docker-Volume), synchrone API | PostgreSQL (zusätzlicher Container) |
| ADR-05 | Zentraler `fetch`-Client mit `ApiError` | Einheitliche Fehlerübersetzung, ein Ort für Base-URL und Auth-Header | Verteilte `fetch`-Aufrufe |
| ADR-06 | Ein Container: Express liefert `/api` und das gebaute Frontend (SPA-Fallback); SQLite im Volume `/data` | Passt zur IT25A-Plattform, gleiche Origin ohne CORS, kein nginx/Compose | Zwei Container mit nginx |
| ADR-07 | Kalender als eigene Komponente statt Bibliothek | Volle Kontrolle über Design (Pills, Chips, Tagesliste), keine zusätzliche Abhängigkeit | vanilla-calendar-pro, FullCalendar |
