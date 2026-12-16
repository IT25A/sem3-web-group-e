# Webprogrammierung & API-Entwicklung (WiSe 2026)

> **Projekt:** Schülerverwaltung · **Team:** Anes Rebahi, Friedrich Graetz, Amir Al-Yusufi · **Abgabe:** So, 20.12.2026, 23:59

Kombinierte Laborarbeit für die Modulteile **Webprogrammierung** (Single Page Application) und **API-Entwicklung** (HTTP Web-API) in einem Mono-Repository.

## Kurzbeschreibung
Die Anwendung ist eine webbasierte Schülerverwaltung. Sie ersetzt verstreute Excel-Listen und Zettelwirtschaft durch einen zentralen, durchsuchbaren Datenbestand. Schülerinnen und Schüler lassen sich dort erfassen, filtern, einsehen, bearbeiten und löschen. Zusätzlich können Nutzer sich Einträge lokal als persönliche Merkliste speichern.

Zielgruppe: Lehrkräfte, Sekretariate und Schulleitungen, die schnell und zuverlässig auf Schülerdaten zugreifen müssen. Der Zugriff erfolgt geschützt über Registrierung und Login.

Warum Web-App mit eigener Web-API?

Zentrale Datenhaltung: Mehrere Nutzer arbeiten gleichzeitig auf demselben, stets aktuellen Datenbestand, ohne Installation und unabhängig vom Betriebssystem.

Klare Trennung von Oberfläche und Logik: Die Vue-3-SPA (Frontend) kommuniziert ausschließlich über die eigene REST-Web-API (Backend). Validierung, Authentifizierung sowie Pagination und Filterung liegen serverseitig. Das erhöht die Sicherheit, Wartbarkeit und Testbarkeit.

Wiederverwendbarkeit: Die dokumentierte API kann später von weiteren Clients (z. B. Mobile-App oder andere Systeme) genutzt werden.

Gute Nutzererfahrung: Die SPA reagiert ohne Seiten-Reloads schnell, und lokale Daten (Merkliste, Einstellungen) bleiben dank Browser-Storage auch ohne Server-Roundtrip verfügbar.
## Repository-Struktur
- `frontend/` – Single-Page-Application (Framework: **Vue 3** + Vue Router, Vite)
- `backend/` – HTTP Web-API (Framework & Schnittstelle: `_TODO_`)
- `docs/` – Projektdokumentation & Prüfungsvorbereitung:
  - [`docs/vorbereitung.md`](./docs/vorbereitung.md) – Vollständige Prüfungs-Checkliste (Kano-Modell) & Zeitplan
  - [`docs/requirements-matrix.md`](./docs/requirements-matrix.md) – Contract-First-Matrix (9 Endpoints ↔ 12 Unterseiten)
  - [`docs/architecture.md`](./docs/architecture.md) – Architektur, Datenmodell, Auth, Pagination/Filter, ADRs
  - [`docs/code-style.md`](./docs/code-style.md) – Code-Style, Pflicht-Doc-Kommentare, HTML/CSS/JS-Standards, Tests
  - [`docs/team-workflow.md`](./docs/team-workflow.md) – Git-Workflow, Aufgabenverteilung & Abnahme-Konventionen
  - [`docs/wissenschaftlicher-text-gliederung.md`](./docs/wissenschaftlicher-text-gliederung.md) – Gliederung für den gemeinsamen Text (≥ 1800 Wörter)
- `.github/` – Pull-Request-Checkliste

## Voraussetzungen
- **Node.js:** v26 (siehe [`.nvmrc`](./.nvmrc))
- **npm:** installiert mit Node.js

## Setup & Starten *(nach Framework-Wahl ausfüllen)*

### Backend (`backend/`)
```bash
cd backend
npm install
# _TODO: Startbefehl (z. B. npm run dev)
```

### Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```

### Tests & Coverage (Ziel: ≥ 30 % Line-Coverage)
```bash
# Frontend:
cd frontend
npm run test:coverage
# _TODO: Backend
```
