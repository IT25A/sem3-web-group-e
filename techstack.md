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