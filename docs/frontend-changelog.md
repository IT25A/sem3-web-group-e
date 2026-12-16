# Frontend-Änderungsprotokoll

## 2026-12-16 – Restliche Unterseiten (Start, Statistik, Info, Impressum)

Ziel: Die 4 verbleibenden Platzhalter-Routen aus `docs/requirements-matrix.md` durch echte Seiten ersetzen.

| Datei | Änderung |
|---|---|
| `frontend/src/views/HomeView.vue` | **Neu.** Dashboard (`/`): Kennzahlen (Schüler gesamt, aktuell abwesend), 5 zuletzt angelegte Schüler, Schnellzugriff-Links. Nutzt `listStudents` (GET /students). |
| `frontend/src/views/StatsView.vue` | **Neu.** Statistik (`/stats`): Balkendiagramm Schüler pro Klasse (reines CSS) und Tabelle je Anwesenheitsstatus. Nutzt `listStudents`. |
| `frontend/src/views/AboutView.vue` | **Neu.** Info (`/about`): Projektbeschreibung, Funktionen, API-Status (online/offline) per Testabfrage. |
| `frontend/src/views/ImprintView.vue` | **Neu.** Impressum (`/imprint`): statischer Text. |
| `frontend/src/router/index.js` | Platzhalter-Import entfernt, 4 Routen zeigen auf die neuen Views. |
| `frontend/src/views/__tests__/InfoViews.spec.js` | **Neu.** Tests für alle 4 Views. |

Hinweise:
- `PlaceholderView.vue` wird nicht mehr verwendet und kann gelöscht werden.
- Stats und Home laden aktuell mit `limit: 1000`. Sobald das Backend läuft, wäre ein eigener Stats-Endpoint sauberer.
- Beim Wechsel von Mocks auf das echte Backend muss `USE_MOCK = false` in `api/students.js` gesetzt werden.
