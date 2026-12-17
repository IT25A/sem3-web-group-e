# Architektur-Dokumentation

> **Status:** Frontend vollständig umgesetzt (inkl. WebAssembly & Tests); Backend-Abschnitte (`_TODO_`) folgen im Backend-Modulteil  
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
├── frontend/                  # Single Page Application (Vue 3 + Vite)
│   ├── scripts/
│   │   └── build-wasm.mjs     # Zero-Dependency-Compiler & Selbsttest für stats.wasm
│   └── src/
│       ├── api/               # Zentraler HTTP-Client (client.js), Auth & Schüler-API inkl. Mock-Schalter
│       ├── assets/            # Design-Tokens (base.css) & globale UI-/Animations-Regeln (main.css)
│       ├── components/        # Wiederverwendbare UI-Komponenten (StatusBadge, LoadingSpinner, AppToast)
│       ├── router/            # SPA-Routing (12 Unterseiten + 404) & Auth-Guard
│       ├── storage/           # Client-Storage-CRUD (notes.js über localStorage)
│       ├── stores/            # Reaktive States für Auth, Theme & Toasts
│       ├── test/              # Vitest-Setup (WASM-Preload & jsdom-Helfer)
│       ├── views/             # Alle 13 Seiten-Views
│       └── wasm/              # WebAssembly-Modul (stats.wat, stats.wasm) & JS-Wrapper (statsWasm.js)
├── backend/                   # HTTP Web-API & Datenbankzugriff (_TODO_)
├── docs/                      # Architektur, Code-Style, Anforderungen, wissenschaftlicher Text
└── .github/                   # Pull-Request-Vorlage
```

---

## 3. Datenmodell

| Entität | Felder & Typen | Beziehungen | Persistenz |
|---|---|---|---|
| `User` | `name, email, subject, role, passwordHash` (`_TODO_` Backend-DB) | `1:n` zu `Student` / `StudentEntry` | Datenbank (`_TODO_`) |
| `Student` (Hauptressource) | `id, name, class (7a–10c), birthdate, email, status (anwesend/krank/entschuldigt/unentschuldigt)` | `1:n` zu `StudentEntry` | Datenbank (`_TODO_`) / Frontend-Mock |
| `StudentEntry` (Nebenressource) | `id, type (Fehlzeit/Note/Bemerkung), date, note` | `n:1` zu `Student` | Datenbank (`_TODO_`) / Frontend-Mock |
| `LocalNote` (Client-Notiz) | `id, title, category, content, updatedAt` | – (lokal pro Browser) | `localStorage` (`schulkompass.notes`) |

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

### 4.5 WebAssembly-Berechnungen (`frontend/src/wasm/`)
- **Modul:** Eigenes WebAssembly-MVP-Modul (`stats.wat` → `stats.wasm`, kompiliert & validiert über `frontend/scripts/build-wasm.mjs`) ohne externe Build-Abhängigkeiten.
- **Ausgelagerte Berechnungen:**
  - `computeAttendancePermille`: Gerundete Anwesenheitsquote in Promille.
  - `computeClassStats`: Mittelwert, Standardabweichung (`f64.sqrt`), Minimum, Maximum und Gini-Ungleichverteilung über das lineare WASM-Memory.
  - `simulateAttendanceRisk`: Deterministische Monte-Carlo-Simulation (`xorshift32`-PRNG) über bis zu 600.000 simulierte Schülertage (z. B. 2.500 Läufe × 20 Tage) inklusive Histogramm-Auswertung für das 95-%-Perzentil (`p95`) und Risiko kritischer Tage (< 80 % Anwesenheit).
- **Fallback:** Bei deaktiviertem oder nicht ladbarem WebAssembly greift `statsWasm.js` automatisch auf eine funktionsgleiche JavaScript-Implementierung zurück.

### 4.6 Designsystem, Animationen & Barrierefreiheit
- **Designsystem:** Semantische CSS-Custom-Properties für Light- und Dark-Mode in `base.css` und `main.css` inkl. `color-scheme`-Unterstützung für native Formularelemente.
- **Animationen:** Vue `<Transition>`/`<TransitionGroup>` für Seitenwechsel, Listen und Toasts sowie CSS-Keyframes (`fadeSlideUp`, `growBar`, `spin`) mit `@media (prefers-reduced-motion: reduce)`.
- **Barrierefreiheit:** WCAG-AA-Kontrastvariablen, Skip-Link (`#main-content`), sichtbarer Fokus (`:focus-visible`), `aria-live`-Statusmeldungen, `<th scope="col">` und responsives Layout inkl. mobilem Navigationsmenü.

---

## 5. Architekturentscheidungen (ADR-Log)

| Nr. | Entscheidung | Begründung | Verworfene Alternative(n) |
|---|---|---|---|
| ADR-01 | Mono-Repo (`frontend/` + `backend/`) | Gemeinsame Versionierung, einheitlicher Abgabe-Commit | Zwei getrennte Repositories |
| ADR-02 | Vue 3 + Vite + Vue Router (SPA) | Schnelle Entwicklung, reaktive Komponenten, integriertes Routing inkl. Auth-Guards | React / reines Vanilla-JS |
| ADR-03 | `_TODO_ API-Technologie & Backend` | `_TODO_` | `_TODO_` |
| ADR-04 | `_TODO_ Datenbank` | `_TODO_` | `_TODO_` |
| ADR-05 | Eigenes MVP-WebAssembly (`stats.wat`/`stats.wasm`) | Zero-Dependency-Integration in Vite & Vitest, echte Auslagerung von Statistik- und Monte-Carlo-Berechnungen | Rust/Emscripten-Toolchain mit schwerem Build-Setup; reine JS-Berechnung |
| ADR-06 | Zentraler `fetch`-Client mit `VITE_USE_MOCK`-Schalter | Nahtloser Wechsel zwischen lokalen Mock-Daten und echtem Backend bei einheitlicher Fehlerübersetzung (`ApiError`) | Verteilte `fetch`-Aufrufe in den Views |
