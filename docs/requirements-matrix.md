# Anforderungs- & Contract-Matrix (3 Personen, kombinierte Abgabe)

> Dieses Dokument dient ab Tag 1 als **verbindlicher API-Contract** zwischen `frontend/` und `backend/` sowie als **Abnahme-Nachweis** aller quantitativen Prüfungskriterien.

---

## 1. API-Endpoints (Ziel: 9 Endpoints für 3 Pers. · Basis-Minimum: 4)

> **Kombi-Basismerkmal (Folie 20):** **Jeder** hier aufgeführte Endpoint **muss** vom Frontend aktiv verwendet werden!  
> **Leistungsmerkmale:** Level 2 Richardson-Maturity-Model · Vollständiges CRUD · Pagination + Filter (min. 3 Eigenschaften) · (Basic-)Auth in min. 1 Endpoint + Registrierung.

| # | Methode & Pfad | Beschreibung | Prüfungskriterium (CRUD / Auth / Reg / Filter+Page) | Statuscodes | Genutzt auf Frontend-Seite(n) | Verantwortlich | Status |
|---|---|---|---|---|---|---|---|
| 1 | `POST /api/...` | *TODO (z. B. Registrierung)* | Registrierung | `201, 400, 409` | *TODO (#...)* | Person A / B | ⬜ |
| 2 | `POST /api/...` | *TODO (z. B. Login / Session)* | Auth | `200, 401` | *TODO (#...)* | Person A / B | ⬜ |
| 3 | `GET /api/...` | *TODO (Liste mit Pagination & Filter)* | Read (List), Pagination, Filter (≥ 3 Felder) | `200, 400` | *TODO (#...)* | Person A / B | ⬜ |
| 4 | `GET /api/.../:id` | *TODO (Einzelressource)* | Read (Detail) | `200, 404` | *TODO (#...)* | Person A / B | ⬜ |
| 5 | `POST /api/...` | *TODO (Ressource erstellen)* | Create, Auth | `201, 400, 401` | *TODO (#...)* | Person A / B | ⬜ |
| 6 | `PUT/PATCH /api/.../:id` | *TODO (Ressource aktualisieren)* | Update, Auth | `200, 400, 401, 404` | *TODO (#...)* | Person A / B | ⬜ |
| 7 | `DELETE /api/.../:id` | *TODO (Ressource löschen)* | Delete, Auth | `200/204, 401, 404` | *TODO (#...)* | Person A / B | ⬜ |
| 8 | `GET /api/...` | *TODO (z. B. Kategorien / Profil / Stats)* | Read / Auth | `200, 401` | *TODO (#...)* | Person A / B | ⬜ |
| 9 | `POST/PATCH /api/...` | *TODO (z. B. Sekundärressource / Aktion)* | Create/Update | `200/201, 400` | *TODO (#...)* | Person A / B | ⬜ |

---

## 2. Frontend-Unterseiten / Routen (Ziel: 12 Unterseiten für 3 Pers. · Basis-Minimum: 6)

> **Leistungsmerkmale:** 12 Unterseiten · 9 API-Interaktionen · min. 1 Formular (> 3 Felder) mit Submit-Logik · CRUD mit IndexedDB / LocalStorage / SessionStorage.

| # | Route (Pfad) | Zweck / Inhalt | Verwendete API-Interaktionen (Endpoint #) | Formular (> 3 Felder) / Client-Storage (CRUD) | Verantwortlich | Status |
|---|---|---|---|---|---|---|
| 1 | `/` | *TODO (Startseite / Dashboard)* | *TODO* | *TODO* | Person B / C | ⬜ |
| 2 | `/login` | *TODO (Anmeldung)* | *TODO* | *TODO* | Person B | ⬜ |
| 3 | `/register` | *TODO (Registrierung)* | *TODO* | Formular prüfen (≥ 4 Felder?) | Person B | ⬜ |
| 4 | `/items` | *TODO (Übersicht + Pagination + 3-Filter)* | *TODO* | *TODO* | Person B | ⬜ |
| 5 | `/items/new` | *TODO (Erstellen-Formular)* | *TODO* | Formular (> 3 Felder) | Person B | ⬜ |
| 6 | `/items/:id` | *TODO (Detailansicht)* | *TODO* | *TODO* | Person B | ⬜ |
| 7 | `/items/:id/edit` | *TODO (Bearbeiten)* | *TODO* | Formular (> 3 Felder) | Person B | ⬜ |
| 8 | `/saved` | *TODO (Lokale Merkliste / Entwürfe)* | *TODO* | Client-Storage CRUD | Person C | ⬜ |
| 9 | `/profile` | *TODO (Benutzerprofil / Einstellungen)* | *TODO* | Theme/Settings in Storage | Person C | ⬜ |
| 10 | `/stats` | *TODO (Auswertung / Übersicht)* | *TODO* | *TODO* | Person C | ⬜ |
| 11 | `/about` | *TODO (Info / Hilfe / API-Status)* | *TODO* | *TODO* | Person C | ⬜ |
| 12 | `/imprint` *(oder Fachroute)* | *TODO (12. Fach-Unterseite)* | *TODO* | *TODO* | Person B / C | ⬜ |

---

## 3. Abnahme-Check (vor letztem Commit auf `main`)
- [ ] **100 % Endpoint-Abdeckung:** Jeder der 9 Endpoints oben hat mindestens eine echte Frontend-Seite eingetragen und funktioniert end-to-end.
- [ ] **9+ API-Interaktionen:** Mindestens 9 verschiedene API-Interaktionen im Frontend umgesetzt.
- [ ] **12 Unterseiten:** Alle 12 Routen der SPA sind erreichbar, verlinkt und fehlerfrei (inkl. sinnvollem 404-Fallback).
- [ ] **Filter & Pagination:** Ein Datensatz unterstützt Pagination + Filterung nach mindestens **3 Eigenschaften** über API & UI.
- [ ] **Formular & Storage:** Mindestens 1 Formular mit **> 3 Feldern** + Submit-Logik und vollständiges **CRUD** auf LocalStorage/SessionStorage/IndexedDB verifiziert.
