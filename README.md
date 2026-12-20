# SchulKompass – Webprogrammierung & API-Entwicklung (WiSe 2026)

> **Team:** Anes Rebahi, Friedrich Graetz, Amir Al-Yusufi · **Abgabe:** So, 20.12.2026, 23:59

Kombinierte Laborarbeit für die Modulteile **Webprogrammierung** (Single Page Application) und **API-Entwicklung** (HTTP Web-API) in einem Mono-Repository.

## Kurzbeschreibung
SchulKompass ist ein webbasiertes Klassenbuch mit Schülerverwaltung für die Sekundarstufe I (Klassen 7 bis 10). Es ersetzt verstreute Excel-Listen durch einen zentralen, durchsuchbaren Datenbestand: Schüler und Klassen verwalten, Unterrichtsstunden samt Anwesenheit im Klassenbuch führen sowie Fehltage, Elternsprechtage und Klassentermine in einem Kalender einsehen. Zielgruppe sind Lehrkräfte, Sekretariate und Schüler weiterführender Schulen. Die Vue-3-Single-Page-Application kommuniziert ausschließlich über die eigene REST-API (Express + SQLite) mit dem Backend; Authentifizierung, Pagination und Filterung liegen serverseitig. Lokale Notizen und die Theme-Einstellung bleiben im Browser (`localStorage`).

## Repository-Struktur
- `frontend/` – Single-Page-Application (**Vue 3**, Vue Router, Vite)
- `backend/` – HTTP Web-API (**Express 5**, **SQLite** via better-sqlite3, **TypeScript**)
- `docs/` – Projektdokumentation:
  - [`requirements-matrix.md`](./docs/requirements-matrix.md) – Endpoints ↔ Unterseiten
  - [`architecture.md`](./docs/architecture.md) – Architektur, Datenmodell, Auth, ADRs
  - [`code-style.md`](./docs/code-style.md) – Code-Style, Doc-Kommentare, Tests
  - [`wissenschaftlicher-text.md`](./docs/wissenschaftlicher-text.md) – fertiger wissenschaftlicher Text (Gliederung: [`wissenschaftlicher-text-gliederung.md`](./docs/wissenschaftlicher-text-gliederung.md))
  - [`techstack.md`](./techstack.md) – Aufgabenstellung und Anforderungen
- `Dockerfile`, `app.it25a.yml`, `.github/workflows/deploy.yml` – Deployment auf der IT25A-Plattform

## Funktionsumfang
- **Startseite = Kalender:** Fehltage aus dem Klassenbuch, Elternsprechtage und Klassentermine in einer Monatsansicht (Kennzahlen-Pills als Schnellfilter, Filter nach Typ/Klasse/Schüler, Tastaturnavigation, Tagesliste). Lehrkräfte legen Termine an (mit Schüler = Elternsprechtag, ohne = Klassentermin) und löschen sie. **Schüler sehen nur ihre eigenen Fehltage und Elternsprechtage sowie die Klassentermine ihrer Klasse.**
- **Schüler:** anlegen, anzeigen, bearbeiten, löschen und Einträge (Fehlzeit, Note, Bemerkung) erfassen; Liste mit Pagination und 3 kombinierbaren Filtern.
- **Klassen & Klassenbuch:** Klassen anlegen, Schüler hinzufügen; pro Klasse und Tag Unterrichtsstunden (Fach, Thema, Hausaufgabe) erfassen/bearbeiten und die Anwesenheit pro Stunde erfassen (nur Lehrkräfte).
- **Auth & lokale Daten:** Registrierung, Login, geschützte Routen, lokale Notizen-CRUD und Dark-/Light-Mode im `localStorage`.
- **Design & Barrierefreiheit:** responsives Designsystem, Skip-Link, sichtbarer Fokus, ARIA-Attribute, `prefers-reduced-motion`.
- **13 Unterseiten + 404-Fallback** (siehe [`requirements-matrix.md`](./docs/requirements-matrix.md)).

## Voraussetzungen
- **Node.js:** v26 (siehe [`.nvmrc`](./.nvmrc)); das Backend führt TypeScript direkt in Node aus (kein Build-Schritt).

## Setup & Starten
```bash
npm run install:all   # einmalig: Abhängigkeiten (Root, backend/, frontend/) installieren
npm run dev           # Backend (Port 3000) und Frontend (http://localhost:5173) zusammen starten
```
Einzeln: `npm run dev:backend` und `npm run dev:frontend`. Vite leitet `/api` an das Backend weiter, weitere Konfiguration ist nicht nötig. Strg+C beendet beide Prozesse.

Beim ersten Start legt das Backend `data/schulkompass.db` an und füllt sie mit Demo-Daten (Klassen 7a–10c, 19 Schüler, Einträge, Stunden, Termine). Zurücksetzen: Datei löschen und neu starten. Umgebungsvariablen: `PORT` (3000), `DB_FILE` (Datenbankpfad), `STATIC_DIR` (gebautes Frontend mit ausliefern, nur im Docker-Image).

**Demo-Konten:** `lehrer@schule.de` / `schulkompass123` (Lehrer), `sekretariat@schule.de` / `schulkompass321` (Sekretariat), `schueler@schule.de` / `schulkompass` (Schüler Hans Meyer, 10a).

**Typische Startfehler:**
- *„Found another Vite dev process for this project“* → es läuft schon ein Vite-Server; alten Terminal beenden oder `lsof -ti :5173` und den Prozess mit `kill <PID>` stoppen.
- *„address already in use“* (Port 3000) → altes Backend beenden (`lsof -ti :3000`, dann `kill <PID>`).

## Tests & Qualität
```bash
npm test                          # Backend- und Frontend-Tests (mit Coverage)
cd backend && npm run typecheck   # TypeScript-Prüfung
cd frontend && npm run lint:check && npm run format:check
```
Backend: 12 API-Tests (`node:test`, In-Memory-SQLite, ca. 97 % Line-Coverage). Frontend: 78 Tests in 19 Dateien (Vitest, Vue Test Utils, ca. 96 % Line-Coverage). Ziel der Aufgabenstellung: ≥ 30 %.

## Deployment (Docker, IT25A-Plattform)
Ein Container liefert auf Port 3000 die REST-API (`/api`) und das gebaute Frontend (SPA-Fallback); die SQLite-Datei liegt im Volume `/data`.
```bash
docker build -t schulkompass .
docker run --rm -p 3000:3000 -v schulkompass-data:/data schulkompass   # http://localhost:3000
```
- [`Dockerfile`](./Dockerfile): 3 Stages, läuft als User `node`, Healthcheck auf `/api/health`.
- [`app.it25a.yml`](./app.it25a.yml): Service `app` auf `https://<alias>.apps.it25a.de` mit Volume `data:/data`.
- [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml): aus `IT25A/deploy-workflows`; Push auf `main` deployt, Pull Requests bekommen eine Preview.
- **Manuell zu tun:** (1) Repository in `IT25A` öffentlich stellen, (2) per Formular in [`IT25A/apps-registry`](https://github.com/IT25A/apps-registry/issues/new/choose) registrieren, (3) nach dem ersten Build das Paket unter `https://github.com/orgs/IT25A/packages` auf *Public* stellen und den Deploy-Job wiederholen.
