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
  - [`docs/requirements-matrix.md`](./docs/requirements-matrix.md) – Contract-First-Matrix (9 Endpoints ↔ 12 Unterseiten)
  - [`docs/architecture.md`](./docs/architecture.md) – Architektur, Datenmodell, Auth, Pagination/Filter, ADRs
  - [`docs/code-style.md`](./docs/code-style.md) – Code-Style, Pflicht-Doc-Kommentare, HTML/CSS/JS-Standards, Tests
  - [`docs/team-workflow.md`](./docs/team-workflow.md) – Git-Workflow, Aufgabenverteilung & Abnahme-Konventionen
  - [`docs/wissenschaftlicher-text-gliederung.md`](./docs/wissenschaftlicher-text-gliederung.md) – Gliederung für den gemeinsamen Text (≥ 1800 Wörter)
  - [`docs/frontend-changelog.md`](./docs/frontend-changelog.md) – Änderungsprotokoll des Frontends
- `.github/` – Pull-Request-Checkliste

## Funktionsumfang (Frontend)
- **12 Unterseiten + 404-Fallback:** Startseite (Dashboard), Schülerliste, Detailansicht, Anlegen/Bearbeiten, Statistik (inkl. WebAssembly-Auswertung), lokale Notizen, Login, Registrierung, Profil, Info (API-Status) und Impressum (siehe [`docs/requirements-matrix.md`](./docs/requirements-matrix.md)).
- **Schüler-CRUD & Einträge:** Schüler anlegen, anzeigen, bearbeiten und löschen sowie Schüler-Einträge (Fehlzeit, Note, Bemerkung) erfassen; Liste mit Pagination und 3 kombinierbaren Filtern (Name, Klasse, Anwesenheit) inkl. Filter-Reset und Race-Condition-Schutz.
- **WebAssembly-Analyse:** Klassenverteilungs-Kennzahlen (Mittelwert, Standardabweichung, Gini-Balance-Score) und interaktive Monte-Carlo-Anwesenheitsprognose über das kompilierte WebAssembly-Modul (`frontend/src/wasm/stats.wasm`, mit JS-Fallback).
- **Lokale Persistenz & Auth:** Notizen-CRUD (inkl. Kategorie-Filter) und Dark-Mode-Einstellung im `localStorage`, globaler Theme-Toggle im Header, Toast-Feedback und Authentifizierung mit geschützten Routen (`requiresAuth`).
- **Design, Animationen & Barrierefreiheit:** Einheitliches Designsystem (Light-/Dark-Mode, `color-scheme`), Seiten-/Listen-Animationen mit `prefers-reduced-motion`, WCAG-AA-Kontrastvariablen, Skip-Link, sichtbarer Tastaturfokus, ARIA-Attribute, mobiles Navigationsmenü und responsive Layouts.

## Voraussetzungen
- **Node.js:** v26 (siehe [`.nvmrc`](./.nvmrc))
- **npm:** installiert mit Node.js

## Setup & Starten

### Backend (`backend/`)
```bash
cd backend
npm install
npm run dev        # API mit Auto-Reload auf http://localhost:3000/api (TypeScript läuft direkt in Node, kein Build)
npm start          # API ohne Reload
npm run typecheck  # TypeScript-Prüfung (tsc --noEmit)
```
Beim ersten Start wird `data/Klassenbuch.db` (SQLite) angelegt und mit Demo-Daten befüllt (Klassen 7a–10c, 18 Schüler, Einträge, Unterrichtsstunden, 3 Demo-Konten). Konfiguration über Umgebungsvariablen: `PORT` (3000), `DB_FILE`, `CORS_ORIGIN` (Komma-getrennt, Standard: Vite-Dev/Preview), `SEED_DEMO_DATA=false` (kein Seeding).

**Demo-Konten (Backend):** `lehrer@schule.de` / `schulkompass123` (Lehrer), `sekretariat@schule.de` / `schulkompass321` (Sekretariat), `schueler@schule.de` / `schulkompass` (Schüler, nur Lesezugriff).

### Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run build:wasm # Optional: WebAssembly-Modul neu erzeugen & testen
npm run dev        # Entwicklungsserver (Vite)
npm run build      # Produktions-Build
npm run lint       # Linter (Oxlint + ESLint)
npm run format:check # Code-Formatierung prüfen (Prettier)
```

**Mock-Modus & Demo-Zugang:**
- Das Frontend läuft standardmäßig mit lokalen Mock-Daten (`VITE_USE_MOCK=true`). Zum Umschalten auf die echte Web-API kann [`frontend/.env.example`](./frontend/.env.example) nach `frontend/.env` kopiert und `VITE_USE_MOCK=false` (sowie `VITE_API_BASE_URL`) gesetzt werden.
- **Demo-Login (im Mock-Modus):** `lehrer@schule.de` / `schulkompass123` (Alternativ ist eine neue Registrierung unter `/register` möglich).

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
