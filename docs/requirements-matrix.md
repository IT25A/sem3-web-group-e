# Anforderungs- & Contract-Matrix (3 Personen, kombinierte Abgabe)

> Dieses Dokument dient ab Tag 1 als **verbindlicher API-Contract** zwischen `frontend/` und `backend/` sowie als **Abnahme-Nachweis** aller quantitativen Prüfungskriterien.
>
> **Projekt:** SchulKompass – Schülerverwaltung für die Sekundarstufe I (Klassen 7 bis 10).  
> **Basis-URL:** `http://localhost:3000/api` (konfigurierbar über `VITE_API_BASE_URL`). Format: JSON. Geschützte Endpoints erwarten `Authorization: Bearer <token>`.  
> **Status-Legende:** ✅ fertig · 🟨 Frontend fertig (Mock), Backend offen · ⬜ offen

---

## 1. API-Endpoints (Ziel: 9 Endpoints für 3 Pers. · Basis-Minimum: 4)

> **Kombi-Basismerkmal (Folie 20):** **Jeder** hier aufgeführte Endpoint **muss** vom Frontend aktiv verwendet werden!  
> **Leistungsmerkmale:** Level 2 Richardson-Maturity-Model · Vollständiges CRUD · Pagination + Filter (min. 3 Eigenschaften) · (Basic-)Auth in min. 1 Endpoint + Registrierung.

| # | Methode & Pfad | Beschreibung | Prüfungskriterium (CRUD / Auth / Reg / Filter+Page) | Statuscodes | Genutzt auf Frontend-Seite(n) | Verantwortlich | Status |
|---|---|---|---|---|---|---|---|
| 1 | `POST /api/auth/register` | Lehrkraft registrieren. Body: `name, email, subject, password`. Antwort: `{token, user: {name, email, subject, role}}` | Registrierung | `201, 400, 409` | `/register` (#3) | Person A / B | 🟨 |
| 2 | `POST /api/auth/login` | Anmeldung. Body: `email, password`. Antwort: `{token, user: {name, email, subject, role}}` | Auth | `200, 401` | `/login` (#2) | Person A / B | 🟨 |
| 3 | `GET /api/students` | Schülerliste. Query: `page, limit, class, name, status`. Antwort: `{items, page, limit, total, totalPages?}` | Read (List), Pagination, Filter (3 Felder: Klasse, Name, Anwesenheit) | `200, 400` | `/students` (#4), `/about` (API-Status, #11) | Person A / B | 🟨 |
| 4 | `GET /api/students/:id` | Einzelner Schüler inkl. `entries` (Schüler-Einträge) | Read (Detail) | `200, 404` | `/students/:id` (#6), `/students/:id/edit` (#7) | Person A / B | 🟨 |
| 5 | `POST /api/students` | Schüler anlegen. Body: `name, class, birthdate, email, status` | Create, Auth | `201, 400, 401` | `/students/new` (#5) | Person A / B | 🟨 |
| 6 | `PUT /api/students/:id` | Schüler ändern. Body wie #5 | Update, Auth | `200, 400, 401, 404` | `/students/:id/edit` (#7) | Person A / B | 🟨 |
| 7 | `DELETE /api/students/:id` | Schüler löschen (inkl. Einträge) | Delete, Auth | `204, 401, 404` | `/students` (#4), `/students/:id` (#6) | Person A / B | 🟨 |
| 8 | `POST /api/students/:id/entries` | Eintrag anlegen. Body: `type (Fehlzeit/Note/Bemerkung), date, note` | Create (Sekundärressource), Auth | `201, 400, 401, 404` | `/students/:id` (#6) | Person A / B | 🟨 |
| 9 | `GET /api/students/stats` | Kennzahlen: `total, notPresent, perClass, perStatus, latest` (5 neueste Schüler) | Read (Aggregation) | `200` | `/` (#1), `/stats` (#10) | Person A / B | 🟨 |

**Wertebereiche (Contract):**
- `class`: `7a`–`7c`, `8a`–`8c`, `9a`–`9c`, `10a`–`10c`
- `status` (Anwesenheit heute): `anwesend`, `krank`, `entschuldigt`, `unentschuldigt`
- `type` (Eintrag): `Fehlzeit`, `Note`, `Bemerkung`

> **Hinweis Routing:** `GET /api/students/stats` muss im Backend **vor** `GET /api/students/:id` registriert werden.

### Klassenbuch-Endpoints (Backend umgesetzt)

Zusätzlich zu den 9 Schüler-/Auth-Endpoints bietet das Backend das Klassenbuch (Datenbank-gestützt, Tests in `backend/test/`). Alle Fehler nutzen `{ "error": { "code", "message", "details" } }`.

| Methode & Pfad | Zweck | Statuscodes | Auth |
|---|---|---|---|
| `GET /api/classes` | Alle Klassen inkl. `studentCount` | `200` | – |
| `POST /api/classes` | Klasse anlegen, Body `{name}` (z. B. `7d`) | `201, 400, 401, 403, 409` | Lehrer, Sekretariat |
| `DELETE /api/classes/:id` | Leere Klasse löschen | `204, 401, 403, 404, 409` | Lehrer, Sekretariat |
| `GET /api/classes/:id/students` | Schüler einer Klasse (Pagination, Filter `name`, `status`; Standard `limit=100`) | `200, 400, 404` | – |
| `POST /api/classes/:id/students` | Schüler in der Klasse anlegen, Body `name, birthdate, email?, status?` | `201, 400, 401, 403, 404` | Lehrer, Sekretariat |
| `GET /api/lessons?classId=&date=&subject=` | Stundenplan/Klassenbuch (alle Filter optional) | `200, 400` | – |
| `GET /api/lessons/:id` | Stunde inkl. Anwesenheit aller Schüler (`status: null` = nicht erfasst) | `200, 404` | – |
| `POST /api/lessons` | Klassenbuch-Eintrag: `classId, subject, date, period?, topic, homework?` | `201, 400, 401, 403` | Lehrer |
| `PUT /api/lessons/:id` | Eintrag bearbeiten (Klasse unveränderlich) | `200, 400, 401, 403, 404` | Lehrer |
| `DELETE /api/lessons/:id` | Eintrag samt Anwesenheiten löschen | `204, 401, 403, 404` | Lehrer |
| `PUT /api/lessons/:id/attendance` | Anwesenheit/Fehlzeit eines Schülers (Upsert): `studentId, status, note?`; bei Stunden von heute wird zusätzlich `students.status` aktualisiert | `200, 400, 401, 403, 404` | Lehrer |
| `DELETE /api/students/:id` | Schüler entfernen (wie oben) | `204, 401, 403, 404` | Lehrer, Sekretariat |

`GET /api/students/:id` enthält zusätzlich `absences` (Datum, Stunde, Fach, Status) – damit ist nachvollziehbar, *wann* ein Schüler gefehlt hat. `GET /api/health` liefert `{status: "ok"}` für Docker-Healthchecks.

---

## 2. Frontend-Unterseiten / Routen (Ziel: 12 Unterseiten für 3 Pers. · Basis-Minimum: 6 · umgesetzt: 15)

> **Leistungsmerkmale:** 12 Unterseiten · 9 API-Interaktionen · min. 1 Formular (> 3 Felder) mit Submit-Logik · CRUD mit IndexedDB / LocalStorage / SessionStorage.

| # | Route (Pfad) | Zweck / Inhalt | Verwendete API-Interaktionen (Endpoint #) | Formular (> 3 Felder) / Client-Storage (CRUD) | Verantwortlich | Status |
|---|---|---|---|---|---|---|
| 1 | `/` | Dashboard: Kennzahlen, zuletzt angelegte Schüler, Schnellzugriff | #9 | – | Person B / C | ✅ |
| 2 | `/login` | Anmeldung | #2 | Formular (2 Felder) | Person B | ✅ |
| 3 | `/register` | Registrierung | #1 | Formular (5 Felder) mit Validierung | Person B | ✅ |
| 4 | `/students` | Schülerliste mit Pagination + 3 Filtern, Löschen | #3, #7 | – | Person B | ✅ |
| 5 | `/students/new` | Schüler anlegen (Auth) | #5 | Formular (5 Felder) | Person B | ✅ |
| 6 | `/students/:id` | Detail inkl. Einträge (Fehlzeit/Note/Bemerkung), Löschen | #4, #7, #8 | Eintrags-Formular (3 Felder) | Person B | ✅ |
| 7 | `/students/:id/edit` | Schüler bearbeiten (Auth) | #4, #6 | Formular (5 Felder) | Person B | ✅ |
| 8 | `/saved` | Lokale Notizen (Erstellen, Lesen, Ändern, Löschen) | – | Client-Storage CRUD (`localStorage`, Schlüssel `schulkompass.notes`), Formular (3 Felder) | Person C | ✅ |
| 9 | `/profile` | Benutzerprofil (Auth), Dark-Mode-Einstellung (synchron mit Header-Toggle), Logout | – | Theme in `localStorage` (`schulkompass.theme`) | Person C | ✅ |
| 10 | `/stats` | Auswertung: Schüler pro Klasse (Balkendiagramm), Anwesenheit, WebAssembly-Klassenanalyse | #9 | – | Person C | ✅ |
| 11 | `/about` | Info zum Projekt, API-Status (online/offline via `GET /health`) | `GET /health` | – | Person C | ✅ |
| 12 | `/imprint` | Impressum | – | – | Person B / C | ✅ |
| 13 | `/classes` | Klassen anlegen/löschen (leer), Schüler einer Klasse auflisten und hinzufügen | `GET/POST /classes`, `DELETE /classes/:id`, `GET/POST /classes/:id/students` | Formular (3 Felder) | Person A / B | ✅ |
| 14 | `/classbook` | Klassenbuch: Stunden einer Klasse/eines Tages, Eintrag erstellen/bearbeiten/löschen, Anwesenheit je Stunde (Auth, Lehrer) | `GET/POST /lessons`, `GET/PUT/DELETE /lessons/:id`, `PUT /lessons/:id/attendance` | Formular (5 Felder) | Person A / B | ✅ |
| 15 | `/calendar` | Kalender (vanilla-calendar-pro): Fehltage, Elternsprechtage, Klassentermine; Lehrer legen Termine an; Schüler sehen nur Eigenes (Auth) | `GET /calendar`, `POST/PUT/DELETE /appointments` | Formular (8 Felder) | Person A / B | ✅ |

> Zusätzlich: `/:pathMatch(.*)*` → 404-Seite. Geschützte Routen (`requiresAuth`): `/students/new`, `/students/:id/edit`, `/profile`, `/classbook`, `/calendar`.

---

## 3. Abnahme-Check (vor letztem Commit auf `main`)
- [x] **100 % Endpoint-Abdeckung:** Jeder Endpoint (die 9 oben, alle Klassenbuch-/Kalender-Endpoints unten und `GET /health`) wird von mindestens einer Frontend-Seite genutzt. Ende-zu-Ende gegen das echte Backend im Browser geprüft; die Aufrufe sind zusätzlich in `frontend/src/api/__tests__/liveContract.spec.js` abgesichert.
- [x] **9+ API-Interaktionen:** Über 30 verschiedene API-Interaktionen im Frontend umgesetzt.
- [x] **15 Unterseiten (Minimum 12):** Alle Routen der SPA sind erreichbar, verlinkt und fehlerfrei (inkl. sinnvollem 404-Fallback).
- [x] **Filter & Pagination:** `GET /students` unterstützt Pagination + Filterung nach 3 Eigenschaften (Klasse, Name, Status) über API & UI.
- [x] **Formular & Storage:** Mindestens 1 Formular mit **> 3 Feldern** + Submit-Logik und vollständiges **CRUD** auf LocalStorage/SessionStorage/IndexedDB verifiziert.
