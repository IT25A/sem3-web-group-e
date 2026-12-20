# API-Contract & Anforderungs-Matrix

> Verbindlicher Vertrag zwischen `frontend/` und `backend/` sowie Abnahme-Nachweis.
> **Basis-URL:** `/api` (im Dev-Server leitet Vite an `http://localhost:3000` weiter). Format JSON. Schreibende Endpoints brauchen `Authorization: Bearer <token>` (sonst `401`).
> **Fehlerformat:** `{ "error": { "message": "…" } }`

## 1. Endpoints (Pflicht: 9, umgesetzt: 22)

| Methode & Pfad | Zweck | Statuscodes | Login |
|---|---|---|---|
| `POST /api/auth/register` | Lehrkraft registrieren (`name, email, subject, password`) → `{token, user}` | `201, 400, 409` | – |
| `POST /api/auth/login` | Anmelden (`email, password`) → `{token, user}` | `200, 401` | – |
| `GET /api/students` | Schülerliste; Query `page, limit, class, name, status` → `{items, page, limit, total, totalPages}` | `200` | – |
| `GET /api/students/stats` | Kennzahlen `total, notPresent, perClass, perStatus, latest` (vor `/:id` registriert) | `200` | – |
| `GET /api/students/:id` | Schüler mit `entries` und `absences` (Fehltage aus dem Klassenbuch) | `200, 404` | – |
| `POST /api/students` | Schüler anlegen (`name, class, birthdate, email?, status?`) | `201, 400, 401` | ✔ |
| `PUT /api/students/:id` | Schüler ändern | `200, 400, 401, 404` | ✔ |
| `DELETE /api/students/:id` | Schüler löschen (inkl. Einträge, Anwesenheit) | `204, 401, 404` | ✔ |
| `POST /api/students/:id/entries` | Eintrag `type (Fehlzeit/Note/Bemerkung), date, note` | `201, 400, 401, 404` | ✔ |
| `GET /api/classes` | Alle Klassen mit `studentCount` | `200` | – |
| `POST /api/classes` | Klasse anlegen (`name`, z. B. `7d`) | `201, 400, 401, 409` | ✔ |
| `GET /api/classes/:id/students` | Schüler einer Klasse (Pagination, Filter `name`, `status`) | `200, 404` | – |
| `POST /api/classes/:id/students` | Schüler in der Klasse anlegen | `201, 400, 401, 404` | ✔ |
| `GET /api/lessons?classId=&date=` | Klassenbuch-Stunden (beide Filter optional) | `200` | – |
| `GET /api/lessons/:id` | Stunde mit Anwesenheit aller Schüler (`status: null` = nicht erfasst) | `200, 404` | – |
| `POST /api/lessons` | Eintrag `classId, subject, date, period?, topic, homework?` | `201, 400, 401` | ✔ |
| `PUT /api/lessons/:id` | Eintrag bearbeiten | `200, 400, 401, 404` | ✔ |
| `PUT /api/lessons/:id/attendance` | Anwesenheit eines Schülers (Upsert): `studentId, status, note?` | `200, 400, 401, 404` | ✔ |
| `GET /api/calendar?classId=&studentId=&from=&to=` | Fehltage + Termine. Lehrer/Sekretariat: alle Klassen, filterbar. **Schüler: nur eigene Fehltage, eigene Elternsprechtage und Klassentermine der eigenen Klasse** | `200, 401` | ✔ |
| `POST /api/appointments` | Termin `classId, date, title, studentId?, startTime?, endTime?, note?` (mit Schüler = Elternsprechtag, sonst Klassentermin) | `201, 400, 401` | ✔ |
| `DELETE /api/appointments/:id` | Termin löschen | `204, 401, 404` | ✔ |
| `GET /api/health` | Lebenszeichen (Docker-Healthcheck, API-Status auf `/about`) | `200` | – |

Werte: `status` = `anwesend`, `krank`, `entschuldigt`, `unentschuldigt`; Klassen z. B. `7a`–`10c`.
Es gibt bewusst nur eine Rollen-Unterscheidung: Konten mit Rolle `Schueler` sehen im Kalender nur Eigenes. Die Oberfläche blendet Bearbeiten-Funktionen für Schüler aus.

## 2. Unterseiten (Pflicht: 12, umgesetzt: 15 + 404)

| Route | Inhalt | Genutzte Endpoints | Login nötig |
|---|---|---|---|
| `/` | Dashboard | `stats` | – |
| `/login`, `/register` | Anmeldung, Registrierung | `auth/*` | – |
| `/students` | Liste mit Pagination + 3 Filtern, Löschen | `GET/DELETE students` | – |
| `/students/new`, `/students/:id/edit` | Formular (5 Felder) | `POST/PUT students` | ✔ |
| `/students/:id` | Detail, Einträge, Fehltage | `GET students/:id`, `entries` | – |
| `/classes` | Klassen, Schüler je Klasse | `classes`, `classes/:id/students` | – |
| `/classbook` | Stunden, Anwesenheit erfassen | `lessons`, `attendance` | ✔ |
| `/calendar` | Kalender (Fehltage, Elternsprechtage, Klassentermine) | `calendar`, `appointments` | ✔ |
| `/saved` | Lokale Notizen (CRUD in `localStorage`) | – | – |
| `/profile` | Profil, Dark-Mode, Logout | – | ✔ |
| `/stats` | Auswertung, WebAssembly-Klassenanalyse | `stats` | – |
| `/about` | Info, API-Status | `health` | – |
| `/imprint` | Impressum | – | – |

## 3. Abnahme

- [x] Alle Endpoints werden vom Frontend genutzt (abgesichert durch `frontend/src/api/__tests__/liveContract.spec.js`)
- [x] 15 Unterseiten, Formulare mit > 3 Feldern (`/students/new`, Terminformular, Klassenbuch-Formular)
- [x] Pagination + Filter nach 3 Eigenschaften (`GET /students`)
- [x] Registrierung + Login, geschützte Schreib-Endpoints
- [x] Client-Storage-CRUD (`/saved`)
- [x] Persistenz in SQLite, Dark-/Light-Mode, automatisierte Tests (Backend und Frontend > 30 % Coverage)
- [ ] Wissenschaftlicher Text (siehe `docs/wissenschaftlicher-text-gliederung.md`)
