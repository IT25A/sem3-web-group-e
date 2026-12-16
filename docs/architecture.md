# Architektur-Dokumentation

> **Status:** Vorlage (nach Wahl von Projektidee & Frameworks ausfüllen)  
> **Prüfungsbezug:** Begeisterungsmerkmal in *Webprogrammierung* (Folie 13) & *API-Entwicklung* (Folie 18)

---

## 1. Systemübersicht (Mono-Repo)

```text
+-----------------------+       HTTP / JSON       +-----------------------+       SQL / ORM       +-------------------+
|   frontend/ (SPA)     | <---------------------> |   backend/ (Web-API)  | <-------------------> |   Datenbank       |
|  - 12 Unterseiten     |   alle 9 Endpoints      |  - 9+ Endpoints       |   Persistierung       |  - _TODO_         |
|  - Client-Storage     |   Auth-Header/Token     |  - Auth/Registrierung |   aller Ressourcen    |                   |
+-----------------------+                         +-----------------------+                       +-------------------+
```

- **Frontend-Framework:** Vue 3 (Composition API) + Vue Router + Vite
- **Backend-Framework & API-Technologie:** `_TODO_` (REST / GraphQL)
- **Datenbank:** `_TODO_` (z. B. SQLite / PostgreSQL)

---

## 2. Verzeichnisstruktur

```text
/
├── frontend/              # Single Page Application
├── backend/               # HTTP Web-API & Datenbankzugriff
├── docs/                  # Architektur, Code-Style, Anforderungen, wissenschaftlicher Text
└── .github/               # Pull-Request-Vorlage & ggf. CI-Checks
```

*(Nach dem Scaffolding um konkrete Unterordner wie `src/views/`, `src/components/`, `src/services/`, `routes/`, `controllers/` ergänzen.)*

---

## 3. Datenmodell

| Entität | Felder & Typen | Beziehungen | Persistenz |
|---|---|---|---|
| `User` | `_TODO_` (id, email/username, passwordHash, createdAt) | `1:n` zu `_TODO_` | Datenbank |
| `_TODO_ (Hauptressource)` | `_TODO_` (mind. 3 filterbare Eigenschaften) | `_TODO_` | Datenbank |
| `_TODO_ (Nebenressource)` | `_TODO_` | `_TODO_` | Datenbank / Client-Storage |

---

## 4. Querschnittskonzepte (Prüfungskriterien)

### 4.1 Authentifizierung & Registrierung
- **Registrierung:** `_TODO_` (Passwort-Hashing, Validierung, Statuscodes `201` / `409` / `400`).
- **Authentifizierung:** `_TODO_` (Basic-Auth / Bearer-Token / OAuth2-OIDC; geschützte Endpoints liefern `401` bzw. `403`).

### 4.2 REST-Reifegrad (Richardson Maturity Model) & Fehlerformat
- **Ziel-Level:** Mindestens Level 2 (Ressourcen-URIs, korrekte HTTP-Methoden `GET`/`POST`/`PUT`/`PATCH`/`DELETE`, semantische Statuscodes); optional Level 3 (HATEOAS-`_links` im Response).
- **Einheitliches Fehlerformat:**
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Beschreibung des Fehlers",
      "details": []
    }
  }
  ```

### 4.3 Pagination & komplexer Filter (min. 3 Eigenschaften)
- **Pagination:** Query-Parameter `?page=1&limit=20` mit Metadaten (`items`, `total`, `page`, `limit`, `totalPages`).
- **Filter:** Mindestens 3 kombinierbare Filter-Eigenschaften auf einem Datensatz (z. B. `?category=...&status=...&search=...`).

### 4.4 Client-seitige Persistenz (CRUD)
- **Technologie:** `localStorage` (Browser-Storage).
- **Anwendungsfall:** Vollständiges CRUD für lokale Lehrer-Notizen auf `/saved` (Schlüssel `schulkompass.notes`) sowie Speicherung der Dark-Mode-Einstellung (`schulkompass.theme`) und der Client-Session (`schulkompass.auth`).

---

## 5. Architekturentscheidungen (ADR-Log)

| Nr. | Entscheidung | Begründung | Verworfene Alternative(n) |
|---|---|---|---|
| ADR-01 | Mono-Repo (`frontend/` + `backend/`) | Gemeinsame Versionierung, einheitlicher Abgabe-Commit | Zwei getrennte Repositories |
| ADR-02 | Vue 3 + Vite + Vue Router (SPA) | Schnelle Entwicklung, reaktive Komponenten, integriertes Routing inkl. Auth-Guards | React / reines Vanilla-JS |
| ADR-03 | `_TODO_ API-Technologie & Backend` | `_TODO_` | `_TODO_` |
| ADR-04 | `_TODO_ Datenbank` | `_TODO_` | `_TODO_` |
