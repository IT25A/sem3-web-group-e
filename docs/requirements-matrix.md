# API-Contract & Anforderungs-Matrix

> Verbindlicher Vertrag zwischen `frontend/` und `backend/` sowie Abnahme-Nachweis.
> **Basis-URL:** `/api` (im Dev-Server leitet Vite an `http://localhost:3000` weiter). Format JSON. Alle Endpoints außer Registrierung, Login und Health brauchen `Authorization: Bearer <token>` (sonst `401`). Es gibt nur Lehrkräfte als Benutzer, eine Rollenverwaltung existiert nicht.
> **Fehlerformat:** `{ "error": { "message": "…" } }`

## 1. Endpoints (Pflicht: 9, umgesetzt: 21)

| Methode & Pfad | Zweck | Statuscodes | Login |
|---|---|---|---|
| `POST /api/auth/register` | Lehrkraft registrieren (`name, email, subject, password`) → `{token, user}` | `201, 400, 409` | – |
| `POST /api/auth/login` | Anmelden (`email, password`) → `{token, user}` | `200, 401` | – |
| `GET /api/students` | Schülerliste; Query `page, limit, class, name, status` → `{items, page, limit, total, totalPages}` | `200, 401` | ✔ |
| `GET /api/students/:id` | Schüler mit `absences` (Fehltage aus dem Klassenbuch) | `200, 401, 404` | ✔ |
| `POST /api/students` | Schüler anlegen (`name, class, birthdate, email?, status?`) | `201, 400, 401` | ✔ |
| `PUT /api/students/:id` | Schüler ändern | `200, 400, 401, 404` | ✔ |
| `DELETE /api/students/:id` | Schüler löschen (inkl. Anwesenheit) | `204, 401, 404` | ✔ |
| `GET /api/classes` | Alle Klassen mit `studentCount` | `200, 401` | ✔ |
| `POST /api/classes` | Klasse anlegen (`name`, z. B. `7d`) | `201, 400, 401, 409` | ✔ |
| `GET /api/classes/:id/students` | Schüler einer Klasse (Pagination, Filter `name`, `status`) | `200, 401, 404` | ✔ |
| `POST /api/classes/:id/students` | Schüler in der Klasse anlegen | `201, 400, 401, 404` | ✔ |
| `GET /api/lessons?classId=&date=` | Klassenbuch-Stunden (beide Filter optional) | `200, 401` | ✔ |
| `GET /api/lessons/:id` | Stunde mit Anwesenheit aller Schüler (`status: null` = nicht erfasst) | `200, 401, 404` | ✔ |
| `POST /api/lessons` | Eintrag `classId, subject, date, period?, topic, homework?` | `201, 400, 401` | ✔ |
| `PUT /api/lessons/:id` | Eintrag bearbeiten | `200, 400, 401, 404` | ✔ |
| `DELETE /api/lessons/:id` | Eintrag löschen (inkl. Anwesenheit) | `204, 401, 404` | ✔ |
| `PUT /api/lessons/:id/attendance` | Anwesenheit eines Schülers (Upsert): `studentId, status, note?` | `200, 400, 401, 404` | ✔ |
| `GET /api/calendar?classId=&studentId=&from=&to=` | Fehltage (aus der Anwesenheit, pro Schüler und Tag verdichtet) + Termine aller Klassen; filterbar nach Klasse, Schüler und Zeitraum | `200, 401` | ✔ |
| `POST /api/appointments` | Termin `classId, date, title, studentId?, startTime?, endTime?, note?` (mit Schüler = Elternsprechtag, sonst Klassentermin) | `201, 400, 401` | ✔ |
| `DELETE /api/appointments/:id` | Termin löschen | `204, 401, 404` | ✔ |
| `GET /api/health` | Lebenszeichen (Docker-Healthcheck, API-Status auf `/about`) | `200` | – |

Werte: `status` = `anwesend`, `krank`, `entschuldigt`, `unentschuldigt`; Klassen z. B. `7a`–`10c`.

## 2. Unterseiten (Pflicht: 12, umgesetzt: 13 + 404)

| Route | Inhalt | Genutzte Endpoints | Login nötig |
|---|---|---|---|
| `/` | Startseite = Kalender (Fehltage, Elternsprechtage, Klassentermine; Gäste sehen eine Anmelde-Aufforderung) | `calendar`, `appointments`, `classes`, `classes/:id/students` | ✔ (Kalender) |
| `/login`, `/register` | Anmeldung, Registrierung | `auth/*` | – |
| `/students` | Liste mit Pagination + 3 Filtern, Löschen | `GET/DELETE students` | ✔ |
| `/students/new`, `/students/:id/edit` | Formular (5 Felder) | `POST/PUT students` | ✔ |
| `/students/:id` | Detail mit Fehltagen aus dem Klassenbuch, Bearbeiten, Löschen | `GET/DELETE students/:id` | ✔ |
| `/classes` | Klassen anlegen, Schüler je Klasse, Schüler hinzufügen | `classes`, `classes/:id/students` | ✔ |
| `/classbook` | Stunden erfassen, bearbeiten, löschen; Anwesenheit erfassen | `lessons`, `lessons/:id`, `attendance` | ✔ |
| `/saved` | Lokale Notizen (CRUD in `localStorage`) | – | – |
| `/profile` | Profil, Dark-Mode, Logout | – | ✔ |
| `/about` | Info, API-Status | `health` | – |
| `/imprint` | Impressum | – | – |

