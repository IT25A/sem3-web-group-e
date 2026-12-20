# Webprogrammierung & API-Entwicklung (WiSe 2026)

> **Projektname:** `SchulKompass` · **Team:** Anes Rebahi, Friedrich Graetz, Amir Al-Yusufi · **Abgabe:** So, 20.12.2026, 23:59

Kombinierte Laborarbeit für die Modulteile **Webprogrammierung** (Single Page Application) und **API-Entwicklung** (HTTP Web-API) in einem Mono-Repository.

## Kurzbeschreibung
SchulKompass ist eine webbasierte Schülerverwaltung für die Sekundarstufe I (Klassen 7 bis 10), die verstreute Excel-Listen und Zettelwirtschaft durch einen zentralen, durchsuchbaren Datenbestand ersetzt. Schülerinnen und Schüler lassen sich darin erfassen, filtern, einsehen, bearbeiten und löschen, Fehlzeiten, Noten und Bemerkungen werden als Einträge gepflegt, und einzelne Notizen können zusätzlich lokal gespeichert werden. Zielgruppe sind Lehrkräfte, Sekretariate und Schulleitungen weiterführender Schulen, die schnell und zuverlässig auf Schülerdaten zugreifen müssen. Der Zugriff ist über Registrierung und Login geschützt. Als Web-App mit eigener Web-API eignet sich die Lösung, weil mehrere Nutzer ohne Installation und unabhängig vom Betriebssystem gleichzeitig auf denselben, stets aktuellen Datenbestand zugreifen können. Die Vue-3-Single-Page-Application kommuniziert dabei ausschließlich über die eigene REST-Schnittstelle mit dem Backend. Validierung, Authentifizierung, Pagination und Filterung liegen serverseitig, was Sicherheit, Wartbarkeit und Testbarkeit erhöht. Die klare Trennung von Oberfläche und Logik ermöglicht es außerdem, die API später für weitere Clients wiederzuverwenden. Lokal gespeicherte Daten wie Notizen und Einstellungen bleiben dank Browser-Storage ohne Server-Roundtrip verfügbar.

## Repository-Struktur
- `frontend/` – Single-Page-Application (Framework: **Vue 3** + Vue Router, Vite)
- `backend/` – HTTP Web-API (**Express 5 + SQLite (better-sqlite3), TypeScript**, REST)
- `docs/` – Projektdokumentation & Prüfungsvorbereitung:
  - [`docs/vorbereitung.md`](./docs/vorbereitung.md) – Vollständige Prüfungs-Checkliste (Kano-Modell) & Zeitplan
  - [`docs/requirements-matrix.md`](./docs/requirements-matrix.md) – Contract-First-Matrix (Endpoints ↔ 15 Unterseiten)
  - [`docs/architecture.md`](./docs/architecture.md) – Architektur, Datenmodell, Auth, Pagination/Filter, ADRs
  - [`docs/code-style.md`](./docs/code-style.md) – Code-Style, Pflicht-Doc-Kommentare, HTML/CSS/JS-Standards, Tests
  - [`docs/wissenschaftlicher-text-gliederung.md`](./docs/wissenschaftlicher-text-gliederung.md) – Gliederung für den gemeinsamen Text (≥ 1800 Wörter)
- `.github/` – Pull-Request-Checkliste

## Funktionsumfang (Frontend)
- **15 Unterseiten + 404-Fallback:** Startseite (Dashboard), Schülerliste, Detailansicht, Anlegen/Bearbeiten, Klassen, Klassenbuch, Kalender, Statistik (inkl. WebAssembly-Auswertung), lokale Notizen, Login, Registrierung, Profil, Info (API-Status) und Impressum (siehe [`docs/requirements-matrix.md`](./docs/requirements-matrix.md)).
- **Schüler-CRUD & Einträge:** Schüler anlegen, anzeigen, bearbeiten und löschen sowie Schüler-Einträge (Fehlzeit, Note, Bemerkung) erfassen; Liste mit Pagination und 3 kombinierbaren Filtern (Name, Klasse, Anwesenheit) inkl. Filter-Reset und Race-Condition-Schutz. Die Detailseite zeigt zusätzlich die Fehltage aus dem Klassenbuch.
- **Klassen & Klassenbuch:** Klassen anlegen, Schüler einer Klasse auflisten und hinzufügen; pro Klasse und Tag Unterrichtsstunden mit Fach, Thema und Hausaufgabe erfassen/bearbeiten sowie die Anwesenheit pro Stunde und Schüler erfassen (nur Lehrkräfte).
- **Kalender** (leichtgewichtig mit [vanilla-calendar-pro](https://github.com/uvarov-frontend/vanilla-calendar-pro), ohne Abhängigkeiten, Dark-/Light-Mode): Lehrkräfte und Sekretariat sehen die Fehltage aller Schüler einer Klasse sowie Elternsprechtage und Klassentermine (filterbar nach Klasse und Schüler); Lehrkräfte legen Termine an (mit Schüler = Elternsprechtag, ohne = Klassentermin) und löschen sie. **Schüler sehen nur ihre eigenen Fehltage, ihre eigenen Elternsprechtage und die Klassentermine ihrer Klasse.** Eine Monatstabelle dient als barrierefreie Alternative zur Grafik.
- **WebAssembly-Analyse:** Klassenverteilungs-Kennzahlen (Mittelwert, Standardabweichung, Gini-Balance-Score) über das kompilierte WebAssembly-Modul (`frontend/src/wasm/stats.wasm`, mit JS-Fallback).
- **Lokale Persistenz & Auth:** Notizen-CRUD (inkl. Kategorie-Filter) und Dark-Mode-Einstellung im `localStorage`, globaler Theme-Toggle im Header, Toast-Feedback und Authentifizierung mit geschützten Routen (`requiresAuth`).
- **Design, Animationen & Barrierefreiheit:** Einheitliches Designsystem (Light-/Dark-Mode, `color-scheme`), Seiten-/Listen-Animationen mit `prefers-reduced-motion`, WCAG-AA-Kontrastvariablen, Skip-Link, sichtbarer Tastaturfokus, ARIA-Attribute, mobiles Navigationsmenü und responsive Layouts.

## Voraussetzungen
- **Node.js:** v26 (siehe [`.nvmrc`](./.nvmrc))
- **npm:** installiert mit Node.js

## Setup & Starten

```bash
npm run install:all   # einmalig: Abhängigkeiten von backend/ und frontend/ installieren
npm run dev           # Backend (Port 3000) und Frontend (http://localhost:5173) zusammen starten
```
Oder in zwei Terminals: `npm run dev:backend` und `npm run dev:frontend`. Vite leitet `/api` im Dev-Server an das Backend weiter, es ist keine weitere Konfiguration nötig.

**Typische Startfehler:**
- *„Found another Vite dev process for this project“* → es läuft schon ein Vite-Server (alten Terminal beenden oder `ps aux | grep vite` und den Prozess mit `kill <PID>` stoppen).
- *„Server konnte nicht starten: address already in use“* → Port 3000 ist belegt (altes Backend beenden oder `PORT=3001 npm run dev:backend`; dann in `frontend/vite.config.js` den Proxy anpassen).

### Backend (`backend/`)
```bash
cd backend
npm run dev        # API mit Auto-Reload auf http://localhost:3000/api (TypeScript läuft direkt in Node, kein Build)
npm run typecheck  # TypeScript-Prüfung (tsc --noEmit)
```
Beim ersten Start wird `data/schulkompass.db` (SQLite) angelegt und mit Demo-Daten befüllt (Klassen 7a–10c, 19 Schüler, Einträge, Unterrichtsstunden, Termine, 3 Demo-Konten). Umgebungsvariablen: `PORT` (3000), `DB_FILE` (Pfad der Datenbank), `STATIC_DIR` (gebautes Frontend mit ausliefern, nur im Docker-Image). Zurücksetzen: die Datenbankdatei löschen und neu starten.

**Demo-Konten:** `lehrer@schule.de` / `schulkompass123` (Lehrer), `sekretariat@schule.de` / `schulkompass321` (Sekretariat), `schueler@schule.de` / `schulkompass` (Schüler Hans Meyer, 10a; sieht im Kalender nur eigene Daten).

### Frontend (`frontend/`)
```bash
cd frontend
npm run dev        # Entwicklungsserver (Vite)
npm run build      # Produktions-Build
npm run lint       # Linter (Oxlint + ESLint)
npm run format:check # Code-Formatierung prüfen (Prettier)
npm run build:wasm # Optional: WebAssembly-Modul neu erzeugen & testen
```

**Mock-Modus (optional):** Standard ist das echte Backend. Mit `VITE_USE_MOCK=true` (siehe [`frontend/.env.example`](./frontend/.env.example)) laufen Schülerliste und Login ohne Backend mit Mock-Daten; Klassen, Klassenbuch und Kalender brauchen immer das Backend.

### Deployment (Docker, IT25A-Plattform)
Ein einziger Container liefert unter Port 3000 die REST-API (`/api`) und das gebaute Frontend (SPA-Fallback) aus; die SQLite-Datei liegt im Volume `/data`.
```bash
docker build -t schulkompass .
docker run --rm -p 3000:3000 -v schulkompass-data:/data schulkompass   # http://localhost:3000
```
- [`Dockerfile`](./Dockerfile): 3 Stages (Frontend bauen → Backend-Abhängigkeiten → schlankes Laufzeit-Image, läuft als User `node`, Healthcheck auf `/api/health`, sauberes Beenden per `SIGTERM`).
- [`app.it25a.yml`](./app.it25a.yml): ein Service `app` auf `https://<alias>.apps.it25a.de` mit Volume `data:/data` (SQLite überlebt Updates).
- [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml): unverändert aus `IT25A/deploy-workflows`; jeder Push auf `main` deployt, jeder Pull Request bekommt eine Preview.
- **Noch manuell zu tun:** (1) Repository in `IT25A` öffentlich stellen, (2) per Formular in [`IT25A/apps-registry`](https://github.com/IT25A/apps-registry/issues/new/choose) registrieren (Alias, Titel, Beschreibung) und auf den Merge warten, (3) nach dem ersten Build das Paket unter `https://github.com/orgs/IT25A/packages` auf *Public* stellen und den Deploy-Job wiederholen.
- Hinweis: Die Demo-Daten werden beim ersten Start in die leere Datenbank geschrieben. Danach gilt die Datenbank im Volume; Änderungen am Seed (`backend/src/seed.ts`) wirken nur bei einer neuen, leeren Datenbank.

### Tests & Coverage (Ziel: ≥ 30 % Line-Coverage)
```bash
# Frontend:
cd frontend
npm run test:coverage
# Backend:
cd ../backend
npm test               # Unit- und API-Tests (node:test, In-Memory-SQLite)
npm run test:coverage  # inkl. Line-Coverage (aktuell ca. 99 %)
```
