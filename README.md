# Webprogrammierung & API-Entwicklung (WiSe 2026)

> **Projekt:** Digitales Klassenbuch · **Team:** Anes Rebahi, Friedrich Graetz, Amir Al-Yusufi · **Abgabe:** So, 20.12.2026, 23:59

Kombinierte Laborarbeit für die Modulteile **Webprogrammierung** (Single Page Application) und **API-Entwicklung** (HTTP Web-API) in einem Mono-Repository.

## Kurzbeschreibung
_TODO: Welches Problem löst die Anwendung, wer ist die Zielgruppe und warum eignet sie sich als Web-App mit eigener Web-API?_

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
