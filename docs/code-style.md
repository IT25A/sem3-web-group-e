# Code-Style & Qualitätsstandards

> **Prüfungsbezug:** Leistungsmerkmale Web #3, #6 & API #6 · Begeisterungsmerkmal Doku (Folien 13 & 18)

---

## 1. Formatierung & Editor-Regeln (`.editorconfig`)
- **Zeichensatz:** UTF-8
- **Zeilenenden:** LF (`\n`) — einheitlich über Windows/macOS/Linux (`.gitattributes` erzwingt LF)
- **Einrückung:** 2 Leerzeichen (keine Tabs)
- **Dateiende:** Genau eine abschließende Leerzeile, kein Trailing Whitespace (außer in `.md`)
- **Formatter / Linter:** Frontend: Prettier + ESLint + Oxlint; Backend: TypeScript strict (`npm run typecheck`)

---

## 2. Namenskonventionen
- **Variablen & Funktionen:** `camelCase` (`getUserById`, `submitItemForm`)
- **Klassen, Typen, Komponenten:** `PascalCase` (`ItemCard`, `AuthController`)
- **Konstanten / Env-Keys:** `UPPER_SNAKE_CASE` (`API_BASE_URL`, `DEFAULT_PAGE_SIZE`)
- **API-Routen:** Plural, kleingeschrieben, `kebab-case` (z. B. `/api/students`, `/api/students/:id/entries`)
- **Branches & Commits:** `feat/<thema>`, `fix/<thema>` · Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`)

---

## 3. Pflicht-Dokumentationskommentare (JSDoc / TSDoc)
Jede `public`-Funktion bzw. exportierte Funktion, Methode, Route-Handler-Funktion und Service-Methode **muss** einen Dokumentationskommentar tragen (Prüfungskriterium in **beiden** Modulteilen):

```js
/**
 * Ruft paginierte und gefilterte Einträge aus der API ab.
 * @param {object} filter - Filterkriterien (min. 3 Eigenschaften) und Pagination.
 * @param {number} [filter.page=1] - Aktuelle Seitennummer (1-basiert).
 * @param {number} [filter.limit=20] - Anzahl der Einträge pro Seite.
 * @returns {Promise<{ items: Array<object>, total: number }>} Paginierte Ergebnisliste.
 * @throws {Error} Wenn die API einen Fehlerstatus zurückgibt.
 */
export async function fetchItems(filter) {
  // ...
}
```

---

## 4. HTML-, CSS- & JavaScript-Standards
- **Valides HTML:** Semantische Tags (`<header>`, `<main>`, `<nav>`, `<section>`, `<form>`), korrekte `<label for="...">`-Zuordnung, `<th scope="col">` in Datentabellen, regelmäßige Prüfung mit dem **W3C Markup Validation Service**.
- **Keine Deprecations:** Keine veralteten HTML-Attribute (`align`, `bgcolor`), keine veralteten CSS-Eigenschaften (z. B. `clip-path: inset(50%)` statt `clip: rect(...)`), keine veralteten Web-APIs (`document.write`, synchrones `XMLHttpRequest`, `event.keyCode`), keine veralteten Framework-APIs.
- **Keine Zweckentfremdung:** Semantische Elemente und API-Funktionen nur bestimmungsgemäß verwenden (z. B. `<button>` für Aktionen statt klickbarer `<div>`s, korrekte HTTP-Methoden `GET`/`POST`/`PUT`/`DELETE`).
- **Barrierefreiheit & Bewegung:** `color-scheme` für Light/Dark-Controls sowie `@media (prefers-reduced-motion: reduce)` für Animationen und Übergänge.
- **Browserkompatibilität:** Nutzung etablierter Web-Standards; Tests in mindestens **zwei** aktuellen Browsern (Chrome + Firefox/Edge).

---

## 5. Testing & Coverage (Begeisterungsmerkmal: min. 30 % Line-Coverage)
- **Frontend:** Unit- & Komponenten-Tests mit **Vitest + Vue Test Utils + @vitest/coverage-v8** (inkl. WebAssembly-Tests über vorgeladenes `stats.wasm` in `src/test/setup.js`), Ziel **≥ 30 % Line-Coverage**.
- **Backend:** Unit- & Integrations-Tests (z. B. Auth/Registrierung, CRUD-Endpoints, Pagination/Filter, Fehlerfälle), Ziel **≥ 30 % Line-Coverage**.
- **Test-Benennung:** `*.spec.js` (Frontend) bzw. `*.test.js` / `*.test.ts` mit klarem `describe` / `it`-Aufbau.
