# Webprogrammierung & API-Entwicklung (WiSe 2026)

> **Projektname:** `SchulKompass` · **Team:** Anes Rebahi, Friedrich Graetz, Amir Al-Yusufi · **Abgabe:** So, 20.12.2026, 23:59

Kombinierte Laborarbeit für die Modulteile **Webprogrammierung** (Single Page Application) und **API-Entwicklung** (HTTP Web-API) in einem Mono-Repository.

## Kurzbeschreibung
SchulKompass ist eine webbasierte Schülerverwaltung für die Sekundarstufe I (Klassen 7 bis 10), die verstreute Excel-Listen und Zettelwirtschaft durch einen zentralen, durchsuchbaren Datenbestand ersetzt. Schülerinnen und Schüler lassen sich darin erfassen, filtern, einsehen, bearbeiten und löschen, Fehlzeiten, Noten und Bemerkungen werden als Einträge gepflegt, und einzelne Notizen können zusätzlich lokal gespeichert werden. Zielgruppe sind Lehrkräfte, Sekretariate und Schulleitungen weiterführender Schulen, die schnell und zuverlässig auf Schülerdaten zugreifen müssen. Der Zugriff ist über Registrierung und Login geschützt. Als Web-App mit eigener Web-API eignet sich die Lösung, weil mehrere Nutzer ohne Installation und unabhängig vom Betriebssystem gleichzeitig auf denselben, stets aktuellen Datenbestand zugreifen können. Die Vue-3-Single-Page-Application kommuniziert dabei ausschließlich über die eigene REST-Schnittstelle mit dem Backend. Validierung, Authentifizierung, Pagination und Filterung liegen serverseitig, was Sicherheit, Wartbarkeit und Testbarkeit erhöht. Die klare Trennung von Oberfläche und Logik ermöglicht es außerdem, die API später für weitere Clients wiederzuverwenden. Lokal gespeicherte Daten wie Notizen und Einstellungen bleiben dank Browser-Storage ohne Server-Roundtrip verfügbar.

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
# Frontend: cd frontend; npm run test:coverage
# _TODO: Backend
```
