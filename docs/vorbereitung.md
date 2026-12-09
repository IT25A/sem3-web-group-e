# Vorbereitung Webprogrammierung & API-Entwicklung (WiSe 2026)

> **Abgabe:** Sonntag, 20.12.2026, 23:59 (Moodle + letzter Commit im Repository)  
> **Modus:** 3 Personen · Kombinierte Abgabe (Frontend + eigenes Backend) im Mono-Repo

---

## 1. Kano-Bewertungsprinzip & Strategie (Folien 7–9)

- **Separate & undifferenzierte Bewertung:** Beide Modulteile (*Webprogrammierung* und *API-Entwicklung*) werden getrennt mit „mit Erfolg“ oder „ohne Erfolg“ bewertet. Das Modul ist **nur bestanden, wenn beide Teile „mit Erfolg“ bestehen**.
- **Basismerkmale (100 % Pflicht):** Fehlt auch nur ein Basismerkmal, führt dies automatisch zu „ohne Erfolg“.
- **Leistungsmerkmale (mind. 50 % = mind. 4 von 8 je Modulteil vollständig):**
  - Ein Leistungsmerkmal gilt als unvollständig, wenn funktionsbeeinträchtigende Fehler auftreten.
  - **Reihenfolge:** Erst alle Basismerkmale und möglichst viele Leistungsmerkmale fehlerfrei umsetzen, bevor Zeit in Begeisterungsmerkmale fließt.
- **Begeisterungsmerkmale (optional):** Können *unvollständige* Leistungsmerkmale ausgleichen, aber **keine fehlenden** Leistungsmerkmale ersetzen.

---

## 2. Entscheidungen & Organisatorisches

### Bereits geklärt
- [x] **Gruppengröße:** 3 Personen
- [x] **Umfang:** Kombination *Webprogrammierung* + *API-Entwicklung* in einem Mono-Repo (`frontend/` + `backend/`)
- [x] **API-Strategie:** Eigenes Backend (zwingend nötig für die kombinierte Abgabe)

### Noch offen (blockiert den Code-Start)
- [ ] **Moodle-Gruppenstatus prüfen:** Frist für die Gruppenabgabe war Fr, 30.10.2026 23:59 (nachträgliche Änderung laut Folien nicht möglich — Stand in Moodle sofort verifizieren).
- [ ] **Projektidee festlegen:** Konkretes Problem + Begründung für Web-App & Web-API (inkl. sinnvoller Daten für CRUD, Filter, Pagination, Auth).
- [ ] **Frontend-Framework wählen:** HTML/CSS/JS-basiert (oder darin kompiliert), z. B. Vue 3, React, Svelte oder Angular.
- [ ] **Backend-Framework + Schnittstellentechnologie wählen:** HTTP-basierte API (z. B. REST oder GraphQL).
- [ ] **Remote-Repository & Freigabe einrichten:** GitHub, GitLab oder Bitbucket anlegen, Teammitglieder einladen und Dozent freigeben:
  - GitHub: `hwr-rahnl` / `e_rahnl@doz.hwr-berlin.de`
  - GitLab: `hwr-rahnl` / `e_rahnl@doz.hwr-berlin.de`
  - Bitbucket: `e_rahnl@doz.hwr-berlin.de`

---

## 3. Zusatz-Anforderungen bei Kombination Webseite & API (Folien 20–22)

- [ ] **100 % Endpoint-Nutzung (Basismerkmal):** Die Webseite muss **alle** Endpoints der API aktiv verwenden.
- [ ] **Gemeinsamer wissenschaftlicher Text in Moodle (Basismerkmal):**
  - Umfang bei 3 Personen (kombiniert): **mind. 1800 Wörter** (Empfehlung: 1900–2000 Wörter Puffer)
  - Quellenverweise sind Pflicht
  - **Kein Abstract**; Einleitung und Fazit sind optional
  - Alle Leistungsmerkmale für den Text aus **beiden** Modulteilen bleiben bestehen
- [ ] **Repository-Abgabe (Basismerkmal):** Link zum Repo in Moodle; nur Commits **vor dem 20.12.2026 23:59** zählen (Commit-Historie ist laut Folien nicht nötig, sauberes Arbeiten über Branches wird dennoch empfohlen).

---

## 4. Modulteil 1: Webprogrammierung (Folien 10–14, 3 Personen)

### Basismerkmale (Pflicht)
- [ ] Single Page Application (SPA) mit **min. 6 Unterseiten** und **min. 4 API-Interaktionen**
- [ ] Framework verwendet HTML, CSS und JavaScript (oder kompiliert über Präprozessoren darin)
- [ ] Wissenschaftlicher Text in Moodle + Repository-Link

### Leistungsmerkmale (8 Punkte — mind. 4 vollständig & bugfrei)
- [ ] **1. Angemessene Größe:** **12 Unterseiten** (bei 3 Personen)
- [ ] **2. Angemessene Interaktivität:** **9 API-Interaktionen** (bei 3 Personen)
- [ ] **3. Einhaltung von Standards (HTML, CSS, JS):** keine Zweckentfremdung von Funktionen, keine Deprecations, universelle Browserkompatibilität
- [ ] **4. Formular:** mind. 1 Formular mit **mehr als 3 Feldern** (≥ 4 Felder) und Submit-Logik
- [ ] **5. Client-Storage:** vollständige **CRUD**-Interaktion mit IndexedDB, LocalStorage oder SessionStorage
- [ ] **6. Code-Dokumentation:** (Dokumentations-)Kommentare an mind. jeder `public`-Funktion
- [ ] **7. Text (Framework):** Beschreibung der Kernaspekte des gewählten Frameworks inkl. Begründung für die Wahl
- [ ] **8. Text (Anwendung):** Beschreibung der Anwendung, welches Problem sie löst und warum sie als Web-App geeignet ist

### Begeisterungsmerkmale (optional)
- [ ] Modernes und ansprechendes Design mit Animationen
- [ ] Responsive Design (Bildschirmgrößen und/oder Dark-/Light-Mode)
- [ ] Auslagerung aufwendiger Berechnungen in **WebAssembly**
- [ ] Dokumentation (Architektur, Code-Style, etc.) als Markdown oder AsciiDoc im Repository (`docs/architecture.md`, `docs/code-style.md`)
- [ ] Automatisierte Tests (**min. 30 % Line-Coverage** im Frontend)
- [ ] **Text (Bewertung):** Ausführliche abschließende Bewertung des Frameworks (gute/schlechte Wahl für Anwendungsfall, herausstechende Hilfestellungen/Hindernisse, Vergleich mit anderen Technologien/Frameworks, Ausblick mit Featureideen)

---

## 5. Modulteil 2: API-Entwicklung (Folien 15–19, 3 Personen)

### Basismerkmale (Pflicht)
- [ ] Backend-Anwendung mit HTTP-basierter Schnittstellentechnologie (z. B. REST, GraphQL)
- [ ] **Minimum 4 Endpoints**
- [ ] Wissenschaftlicher Text in Moodle + Repository-Link

### Leistungsmerkmale (8 Punkte — mind. 4 vollständig & bugfrei)
- [ ] **1. Angemessene Größe:** **9 Endpoints** (bei 3 Personen)
- [ ] **2. Reifegrad:** Min. **Level 2 des Richardson-Maturity-Model** in REST (Ressourcen-URIs + korrekte HTTP-Methoden & Statuscodes) oder Vergleichbares
- [ ] **3. CRUD:** Vollständige CRUD-Funktionalität über die API
- [ ] **4. Pagination & Filter:** Pagination und komplexer Filter (**min. 3 Eigenschaften**) für einen Datensatz
- [ ] **5. Authentifizierung:** (Basic-)Authentifizierung in mindestens einem Endpoint **mit Registrierung**
- [ ] **6. Code-Dokumentation:** (Dokumentations-)Kommentare an mind. jeder `public`-Funktion
- [ ] **7. Text (Technologie):** Beschreibung der Kernaspekte der gewählten API-Technologie inkl. Begründung für die Wahl
- [ ] **8. Text (Anwendung):** Beschreibung der Anwendung, welches Problem sie löst und warum sie als Serveranwendung mit Web-API geeignet ist

### Begeisterungsmerkmale (optional)
- [ ] **Level 3 des Richardson-Maturity-Model** (HATEOAS-Links) in REST oder Vergleichbares
- [ ] **OpenID-Connect / OAuth2** Authentifizierung
- [ ] **Datenbank:** Persistierung aller Ressourcen in einer Datenbank
- [ ] Dokumentation (Architektur, Code-Style, etc.) als Markdown oder AsciiDoc im Repository (`docs/architecture.md`, `docs/code-style.md`)
- [ ] Automatisierte Tests (**min. 30 % Line-Coverage** im Backend)
- [ ] **Text (Bewertung):** Ausführliche abschließende Bewertung der Schnittstellentechnologie im Bezug auf das Projekt (gute/schlechte Wahl, Hilfestellungen/Hindernisse, **abweichende Architekturentscheidungen im Vergleich zu anderen in Betracht gezogenen Technologien**, Ausblick mit Featureideen)

---

## 6. Lokale Umgebung (geprüft am 09.12.2026)

| Tool | Status | Hinweis |
|---|---|---|
| Node.js | v26.13.0 ✅ | Passend in `.nvmrc` hinterlegt (`26`) |
| npm | 11.20.0 ✅ | Paketmanager für `frontend/` & `backend/` |
| Git | 2.56.0 ✅ | Default-Branch `main`, LF-Konfiguration aktiv |
| VS Code | ✅ | `code` im PATH verfügbar |
| Chrome | ✅ | Primärbrowser für Entwicklung & DevTools |
| Zweitbrowser (Firefox / Edge) | ⚠️ prüfen | Für Browserkompatibilität (Web #3) einrichten |
| API-Testtool (z. B. VS Code *REST Client* / Bruno / Postman) | ⚠️ einrichten | Erleichtert isolierte API-Tests ab Tag 2 |
| Python | ❌ nicht nutzbar | Nur Windows-Store-Stub; für Node-Stack nicht nötig |

---

## 7. Zeitplan (11 Tage: 09.12. – 20.12.2026)

1. **Tag 1–2 (09.–10.12.):** Moodle-Gruppenstatus prüfen, Projektidee & Tech-Stack festlegen, Remote-Repo + Dozenten-Freigabe einrichten, **Contract-First** in `docs/requirements-matrix.md` definieren, `frontend/` & `backend/` scaffolden.
2. **Tag 3–7 (11.–15.12.):** Parallele Umsetzung von API (9 Endpoints, CRUD, DB, Auth + Registrierung, Pagination + 3-Filter) und Frontend (12 Routen, 9+ API-Interaktionen inkl. aller Endpoints, Formular > 3 Felder, Client-Storage CRUD).
3. **Tag 8–9 (16.–17.12.):** Automatisierte Tests (≥ 30 % Line-Coverage in Frontend & Backend), Doc-Kommentare vervollständigen, Responsive / Dark-Mode, `docs/architecture.md` & `docs/code-style.md` finalisieren, Zweitbrowser- & W3C-HTML-Check.
4. **Tag 10 (18.–19.12.):** Gemeinsamen wissenschaftlichen Text (≥ 1800 Wörter, Quellen, kein Abstract) ausarbeiten & gegenlesen; Abnahme-Check aller Basis- und Leistungsmerkmale.
5. **Tag 11 (20.12.):** Puffer für Bugfixes, finaler Merge auf `main` bis mittags, letzter Commit + Moodle-Upload **deutlich vor 23:59**.
