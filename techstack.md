# Tech Stack und API-Interaktionen: Klassenbuch/Klassenplaner

**Empfehlung:** Vue 3 + Express (Node.js) + SQLite, ausgeliefert mit Docker Compose und nginx. Alle im Team kennen Node und npm, es wird nur eine Sprache (JavaScript/TypeScript) benötigt, und die Deployment-Schritte aus der Vorlesung (Docker, nginx) sind direkt eingebaut.

## Scope und Merkmale

### Aufgabenaufteilung

- Friedrich: DB, Frontend

- Anes: Api, BAckend, Docker

- Amir: Frontend, Design


### Basismerkmale

`Alle`

### Leistungsmerkmale

- `Alle Endpoints der API müssen von der Webpage verwendet werden`

- 12 Unterseiten

- 9 Api-INteraktionen und Endpoints

- Einhaltung von standards

- Mindestens 1 Formular mit mehr als 3 Feldern und einer Submit-Logik

- Interaktion (CRUD) mit IndexedDB, Local- oder SessionStorage

-  Kommentare an min. jeder public-Funktion

- Vollständige CRUD-Funktionalität

- (Pagination und komplexer Filter)

- (Min. Level 2 des Richardson-Maturity-Model)

- Kommentare an min. jeder public-Funktion


### Begeisterungsmerkmal

- Dark-/LIght-Mode

- Persistierung aller Ressourcen in einer Datenbank

- (Automatisierte Tests (min. 30% Line-Coverage))

- (Dokumentation (Architektur, Code-Style, etc.) als Markdown oder
AsciiDoc im Repository)

## Empfohlener Tech Stack

| Schicht | Wahl | Warum |
|---|---|---|
| Frontend | **Vue 3 + Vite** (Composition API, `<script setup>`) | Flachste Lernkurve der drei Frameworks. HTML, CSS und JS bleiben nah an dem, was ihr kennt. React und Angular brauchen mehr Konzepte. |
| Sprache | **TypeScript, nicht strikt** | Der Vite-Vue-Template bringt es mit. Notfalls darf `any` genutzt werden. Reines JavaScript ist auch in Ordnung. |
| Backend | **Node.js + Express** | Alle kennen npm. Eine REST-API mit Express ist schnell verstanden. Spring Boot wäre Overhead, weil nur eine Person Erfahrung hat. |
| Datenbank | **SQLite** (`better-sqlite3`) | Keine Installation, keine Konfiguration, nur eine Datei. Ein Docker-Volume sorgt dafür, dass die Daten erhalten bleiben. |
| Deployment | **Docker Compose** mit 2 Containern | Container 1: nginx liefert das gebaute Vue-Frontend aus und leitet `/api` per Reverse Proxy ans Backend weiter. Container 2: Express-Backend mit SQLite-Volume. |
| Tools | Git, Postman oder Bruno, Thunder Client (VS Code) | API testen, bevor das Frontend fertig ist. |

### Projektstruktur

```
klassenbuch/
├── frontend/      (Vue + Vite, Dockerfile mit nginx)
├── backend/       (Express, Dockerfile)
├── nginx.conf
└── docker-compose.yml
```

## 9 API-Interaktionen

| # | Methode | Endpoint | Zweck |
|---|---|---|---|
| 1 | GET | `/api/classes` | Alle Klassen anzeigen |
| 2 | POST | `/api/classes` | Neue Klasse anlegen |
| 3 | GET | `/api/classes/:id/students` | Schüler einer Klasse auflisten |
| 4 | POST | `/api/classes/:id/students` | Schüler hinzufügen |
| 5 | DELETE | `/api/students/:id` | Schüler entfernen |
| 6 | GET | `/api/lessons?classId=…&date=…` | Unterrichtsstunden/Stundenplan abrufen |
| 7 | POST | `/api/lessons` | Klassenbuch-Eintrag erstellen (Fach, Datum, Thema, Hausaufgabe) |
| 8 | PUT | `/api/lessons/:id` | Eintrag bearbeiten |
| 9 | PUT | `/api/lessons/:id/attendance` | Anwesenheit/Fehlzeiten eines Schülers erfassen |

**Optionale Erweiterungen:**
- `DELETE /api/lessons/:id`
- `GET /api/classes/:id/absences` (Fehlzeiten-Übersicht)
- Externe API, z. B. Nager.Date für Feiertage im Planer

> Klärt vorher kurz mit dem Dozenten, ob "API-Interaktion" interne Endpoints oder externe Aufrufe meint.

## Aufgabenteilung bei wenig Zeit

- **Person mit Spring-Boot-Erfahrung:** Backend und Datenbank (Endpoints 1–9, Datenmodell)
- **Zwei Personen:** Frontend mit Vue (Klassenliste, Schülerliste, Eintragsformular, Anwesenheitsansicht)
- **Eine Person:** Docker, nginx, Compose, README und Dokumentation

## Vorgehen

1. Auf einen **API-Vertrag** einigen (Tabelle oben mit JSON-Beispielen).
2. Frontend und Backend parallel entwickeln, das Frontend zunächst mit Mock-Daten.
3. Reihenfolge: Backend-Grundgerüst → Frontend-Grundgerüst → Anbindung → Docker → Feinschliff.
## Umsetzungsstand (Stand 20.12.2026)

Abgleich mit den Vorgaben aus der Organisationspräsentation (Kano-Modell). Details: [`docs/requirements-matrix.md`](./docs/requirements-matrix.md).

| Merkmal | Stand | Nachweis |
|---|---|---|
| Basis: SPA mit Framework (HTML/CSS/JS), ≥ 6 Unterseiten, ≥ 4 API-Interaktionen | ✔ | Vue 3, 13 Routen (12 Views + 404), 21 Endpoints |
| Basis: Webseite nutzt alle Endpoints der API (Sonderfall Kombination) | ✔ | jeder Endpoint wird von einer View aufgerufen; Pfade/Methoden geprüft in `frontend/src/api/__tests__/endpoints.spec.js` |
| Basis: wissenschaftlicher Text (3 Personen kombiniert ≥ 1800 Wörter, Quellen, kein Abstract) | ✔ | `docs/wissenschaftlicher-text.md` (ca. 2.600 Wörter); offen: Matrikelnummern, Betriebe, KI-Hinweis, PDF-Export |
| Basis: Abgabe als Repository-Link, nur Commits vor Abgabe zählen | offen | Branch in `main` mergen und pushen, Repo für `hwr-rahnl` freigeben |
| 12 Unterseiten / 9 API-Interaktionen und Endpoints | ✔ | 13 Routen; die 9 Endpoints der Tabelle oben sind alle umgesetzt |
| Einhaltung von Standards | ✔ | semantisches HTML, keine deprecated APIs, `prefers-reduced-motion`, ESLint + Prettier |
| Formular mit > 3 Feldern und Submit-Logik | ✔ | Schülerformular (5), Registrierung (5), Terminformular (7), Klassenbuch-Eintrag (5) |
| CRUD mit Local-/SessionStorage/IndexedDB | ✔ | `/saved` (localStorage, `storage/notes.js`) |
| Kommentare an jeder public-Funktion | ✔ | JSDoc im Frontend, TSDoc an allen Route-Handlern und exportierten Funktionen im Backend |
| Vollständige CRUD-Funktionalität | ✔ | Schüler (alle 4), Klassenbuch-Einträge (inkl. `DELETE /api/lessons/:id`), Termine |
| Pagination und komplexer Filter (≥ 3 Eigenschaften) | ✔ | `GET /api/students` (`page`, `limit`, `name`, `class`, `status`) |
| Richardson-Maturity-Model Level 2 | ✔ | Ressourcen-URIs, HTTP-Verben, Statuscodes; kein HATEOAS (Level 3) |
| Registrierung und Authentifizierung | ✔ | `POST /api/auth/register`, `/login`, Bearer-Token, scrypt-Hash; alle Schul-Daten nur mit Anmeldung (`401` sonst) |
| Dark-/Light-Mode, Design, Animationen, Responsive | ✔ | CSS-Variablen, `prefers-color-scheme` + Umschalter, Transitions/Keyframes, Media-Queries |
| Persistierung aller Ressourcen in einer Datenbank | ✔ | SQLite (`backend/src/db.ts`); nur private Notizen, Theme und Session liegen bewusst im Browser |
| Automatisierte Tests (≥ 30 % Line-Coverage) | ✔ | Backend 12 Tests / 99 %, Frontend 77 Tests / ca. 96 % |
| Dokumentation als Markdown | ✔ | `README.md`, `docs/architecture.md`, `docs/code-style.md`, `docs/requirements-matrix.md` |

**Bewusste Abweichungen von der Empfehlung oben**
- **Ein Container statt Docker Compose mit nginx:** Die IT25A-Plattform erwartet genau ein `Dockerfile` und eine `app.it25a.yml`. Express liefert deshalb `/api` und das gebaute Frontend selbst aus (gleiche Origin, kein CORS, kein nginx nötig).
- **Nur Lehrkräfte als Benutzer:** Schüler- und Sekretariats-Konten sowie Rollen gibt es nicht; ebenso keine Schüler-Einträge (`POST /students/:id/entries` entfällt). Die Schülerverwaltung ist eine Lehrer-Funktion.
- **Frontend in JavaScript statt TypeScript** (laut Tabelle erlaubt), Backend in TypeScript ohne Build-Schritt.
- **Nicht umgesetzt (optional/Begeisterung):** WebAssembly-Auslagerung (bewusst entfernt, zusammen mit der Statistikseite), RMM Level 3, OAuth2/OIDC, externe API (Nager.Date), `GET /api/classes/:id/absences` (deckt der Kalender mit Klassenfilter ab).
