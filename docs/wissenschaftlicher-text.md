---
title: "Entwicklung und Bewertung von SchulKompass"
subtitle: "Kombinierte Single-Page-Application mit Vue 3 und REST-Web-API für ein Klassenbuch in der Sekundarstufe I"
lang: de-DE
---

**Laborarbeit Webprogrammierung & API-Entwicklung (WiSe 2026)** · vorgelegt am 20. Dezember 2026

| | |
|---|---|
| **Hochschule** | Hochschule für Wirtschaft und Recht Berlin, Fachbereich Duales Studium Wirtschaft / Technik |
| **Namen** | Anes Rebahi, Friedrich Graetz, Amir Al-Yusufi |
| **Matrikelnummern** | [KONKRETISIEREN: Matrikelnummern der drei Gruppenmitglieder] |
| **Ausbildungsbetriebe** | [KONKRETISIEREN: Ausbildungsbetriebe der drei Gruppenmitglieder] |
| **Studienbereich / Jahrgang** | Informatik, 2025 / IT25A |
| **Gutachter** | Lucas Rahn |
| **Repository** | https://github.com/IT25A/sem3-web-group-e |
| **Anzahl der Wörter** | 2.600 Wörter Fließtext (Kapitel 1–5, ohne Verzeichnisse, Tabelle 1 und Platzhalter) |

# Abkürzungsverzeichnis {.unnumbered}

| | |
|---|---|
| API | Application Programming Interface |
| ARIA | Accessible Rich Internet Applications |
| CORS | Cross-Origin Resource Sharing |
| CRUD | Create, Read, Update, Delete |
| CSS | Cascading Style Sheets |
| DOM | Document Object Model |
| HATEOAS | Hypermedia as the Engine of Application State |
| HMR | Hot Module Replacement |
| HTML | Hypertext Markup Language |
| HTTP | Hypertext Transfer Protocol |
| JSON | JavaScript Object Notation |
| JSX | JavaScript XML |
| OIDC | OpenID Connect |
| REST | Representational State Transfer |
| RMM | Richardson Maturity Model |
| SFC | Single-File Component |
| SPA | Single-Page-Application |
| SQL | Structured Query Language |
| URI | Uniform Resource Identifier |
| WCAG | Web Content Accessibility Guidelines |

# Anwendung und Problemstellung

## Fachliches Problem und Zielgruppe

Im Schulalltag der Sekundarstufe I liegen Schülerstammdaten, Anwesenheitslisten, Elterngesprächstermine und Bemerkungen oft verstreut in Tabellenkalkulationen, Papierlisten oder lokalen Einzeldateien. Greifen mehrere Lehrkräfte parallel auf denselben Jahrgang zu, entstehen abweichende Kopien und hoher Suchaufwand. Besonders mühsam ist die Frage, wer an welchem Tag gefehlt hat und wann die nächsten Elternsprechtage oder Klassentermine stattfinden. SchulKompass fasst diese Informationen für die Klassenstufen 7 bis 10 (7a bis 10c) in einem digitalen Klassenbuch zusammen.

Die Anwendung richtet sich an Lehrkräfte weiterführender Schulen; nur sie können sich registrieren und anmelden. Lehrkräfte legen Klassen und Schüler an, führen pro Klasse und Tag die Unterrichtsstunden mit Fach, Thema und Hausaufgabe und erfassen die Anwesenheit pro Stunde und Schüler („anwesend“, „krank“, „entschuldigt“ oder „unentschuldigt“). Zusätzlich tragen sie Elternsprechtage sowie Klassentermine ein. Alle diese Informationen laufen auf der Startseite in einem Monatskalender zusammen: Dort sehen Lehrkräfte die Fehltage aller Schüler einer Klasse, filterbar nach Klasse und Schüler, neben den Terminen. Ein lokaler Notizbereich dient der privaten Unterrichtsvorbereitung.

## Eignung als Single-Page-Application und Serveranwendung mit Web-API

Für diesen Einsatz passt eine Single-Page-Application (SPA) im Browser besser als installierte Desktop-Software. In Schulen kommen unterschiedliche Endgeräte zum Einsatz, etwa Dienstlaptops, Tablets im Unterricht und Verwaltungsrechner im Sekretariat. Eine Web-App läuft darauf ohne Installation und ohne manuelle Updates. Weil eine SPA Ansichten im Client wechselt und nur Nutzdaten nachlädt, reagieren Listenfilter und Monatswechsel im Kalender unmittelbar, ohne dass die Seite neu geladen wird. Persönliche Notizen und der Dunkelmodus bleiben über den Browser-Speicher (localStorage) auf dem Endgerät erhalten, ganz ohne Serveranfrage (MDN o. J.).

Die gemeinsame Datenbasis muss dennoch auf einem Server mit eigener Web-API liegen. Fehlzeiten und Termine müssen über alle Geräte hinweg konsistent bleiben; eine rein lokale Speicherung erzeugte wieder jene Dateikopien, die SchulKompass ablösen soll. Ein zentrales Backend übernimmt Registrierung und Anmeldung, prüft Schreibzugriffe und führt Filterung sowie Pagination direkt auf dem Datenbestand aus. Bei wachsenden Jahrgängen geht so nur die angezeigte Teilmenge über das Netz. Zudem entscheidet der Server, wer Schülerdaten überhaupt sehen darf: Dass nur angemeldete Lehrkräfte darauf zugreifen, lässt sich nur dort verlässlich durchsetzen, nicht im Browser. Durch die Trennung von Client und Server (Fielding 2000) bleibt die HTTP-Schnittstelle zudem für spätere Clients wie eine mobile Anwesenheits-App nutzbar.

# Frontend-Framework Vue 3

## Begründung der Framework-Wahl

Für die SPA fiel die Wahl auf Vue 3 (Version 3.5.47) mit Vue Router (Version 5.7.1) und Vite (Version 8.4.3). Vue baut direkt auf Standard-HTML, CSS und JavaScript auf und verlangt keine eigene Syntaxerweiterung wie JSX (Vue.js o. J.). Da im Team nur grundlegende Web-Erfahrung vorhanden war, ließen sich vorhandene Kenntnisse schnell in Komponenten umsetzen. Eine Vorlage wie `<button @click="save">` ist für Einsteiger unmittelbar lesbar.

Hinzu kam die geschlossene Werkzeugkette aus dem offiziellen Vue-Umfeld. Routing (Vue Router), Build (Vite) und Komponententests (@vue/test-utils mit Vitest) passen ohne größere Zusatzkonfiguration zusammen (Vue Router o. J.; Vite o. J.; Vitest o. J.). Bei konkurrierenden Lösungen hätten Router, Zustandsverwaltung und Build-Skripte erst aus getrennten Drittpaketen kombiniert werden müssen. Mit Vue stand das Grundgerüst von SchulKompass bereits zu Projektbeginn.

## Kernaspekte von Vue 3, Vue Router und Vite

Das Komponentenmodell von Vue 3 beruht auf Single-File Components (SFC) mit der Dateiendung `.vue`. Jede Datei bündelt HTML-Template, JavaScript-Logik im `<script setup>`-Block und gekapselte Stilregeln (`<style scoped>`) an einem Ort (Vue.js o. J.). In SchulKompass trennt dieser Aufbau die dreizehn Seiten unter `frontend/src/views/` von wiederverwendbaren Bausteinen wie `StatusBadge.vue`, `LoadingSpinner.vue`, `AppToast.vue`, `AbsenceCalendar.vue` und `CalendarDayPanel.vue`. Über die Composition API lassen sich Zustand und Hilfslogik in reguläre JavaScript-Module auslagern. `stores/auth.js`, `stores/theme.js` und `stores/toast.js` exportieren daher direkt reaktive Objekte; eine externe Store-Bibliothek war nicht nötig.

Im Kern verfolgt Vue 3 Datenänderungen über JavaScript-Proxys (`ref`, `reactive`) und aktualisiert abhängige Ableitungen (`computed`) sowie Beobachter (`watch`) gezielt im virtuellen DOM (Vue.js o. J.). Im Kalender (`AbsenceCalendar.vue`) zeigt sich das besonders deutlich: Aus dem geladenen Eintragsbestand berechnen `computed`-Eigenschaften das Monatsraster, die gefilterten Einträge je Tag und die Kennzahlen des Monats. Ein `watch` auf Monat, Klasse und Schüler löst bei jeder Änderung den neuen Abruf aus. Daten werden also nur einmal gehalten und alle Anzeigen leiten sich daraus ab.

Die Navigation zwischen den dreizehn Unterseiten und der 404-Auffangroute steuert Vue Router im History-Modus (`createWebHistory`), was lesbare URLs ohne Seitenneuladung ergibt (Vue Router o. J.). Dynamische `import()`-Aufrufe laden jede View-Komponente erst beim Aufruf der jeweiligen Route. Ein globaler Navigations-Guard (`authGuard` über `router.beforeEach`) setzt den Dokumenttitel und prüft bei Routen mit `meta.requiresAuth` (etwa `/classbook`, `/students/new` und `/profile`), ob eine Sitzung vorliegt. Fehlt sie, leitet der Guard auf `/login` um; die Login-Seite prüft das mitgegebene Rücksprungziel gegen externe Weiterleitungen und führt nach erfolgreicher Anmeldung zur Startseite mit dem Kalender.

Vite übernimmt Entwicklungsserver und Build. Während der Entwicklung liefert der Server native ECMAScript-Module per Hot Module Replacement (HMR) aus, sodass Änderungen an Templates oder Stylesheets ohne Verlust des Anwendungszustands im Browser erscheinen (Vite o. J.). Zusätzlich leitet Vite Anfragen an `/api` im Entwicklungsmodus an das Backend auf Port 3000 weiter. Dadurch läuft die SPA im Browser mit derselben Origin wie die API, und es sind weder CORS-Header noch Umgebungsvariablen nötig. Für den produktiven Einsatz übersetzt `vite build` alle `.vue`-Dateien in regulären HTML-, CSS- und JavaScript-Code.

# Schnittstellentechnologie und Backend-Architektur

## Wahl von REST und Einordnung des Backend-Stacks

Zwischen SPA und Server läuft eine HTTP-basierte REST-API mit JSON-Nutzdaten. Das Datenmodell von SchulKompass besteht aus Klassen, Schülern, Unterrichtsstunden mit Anwesenheit, Terminen und Benutzerkonten. Darauf laufen reguläre Erstellungs-, Lese-, Änderungs- und Löschoperationen (CRUD). Representational State Transfer (REST) nach Fielding (2000) passt zu dieser Ressourcenstruktur: Client-Server-Trennung, Zustandslosigkeit und einheitliche Ressourcen-URIs mit JSON-Repräsentationen greifen unmittelbar mit den HTTP-Methoden und Statuscodes nach RFC 9110 zusammen (Fielding/Nottingham/Reschke 2022). Eine eigene Abfragesprache oder Codegenerierung auf dem Client war dafür nicht nötig.

Als Backend dient ein Node.js-Server im selben Mono-Repository. Das erspart einen Sprachwechsel und verarbeitet JSON ohne zusätzliche Serialisierungsschicht. Verwendet werden Express in Version 5.3.0 als HTTP-Framework (Express o. J.) und better-sqlite3 in Version 13.2.0 für die dateibasierte SQLite-Datenbank (SQLite o. J.). SQLite braucht keinen eigenen Datenbankserver; die gesamte Datenbank liegt in einer einzigen Datei, was lokale Entwicklung und Deployment stark vereinfacht. Das Backend ist in TypeScript geschrieben. Da aktuelle Node.js-Versionen TypeScript-Dateien direkt ausführen können (Node.js o. J.), kommt es ohne Build-Schritt aus; die Typprüfung übernimmt `tsc --noEmit`. Das gesamte Backend umfasst rund 800 Zeilen, verteilt auf je eine Datei für Anwendung, Schema, Demo-Daten und Hilfsfunktionen sowie je ein Modul pro Ressource (Authentifizierung, Schüler, Klassen, Unterrichtsstunden, Kalender). Sämtliche SQL-Abfragen sind vorbereitete Statements mit Parametern; Benutzereingaben werden nie in SQL-Text eingesetzt.

## Kernaspekte des REST-Vertrags für SchulKompass

Um paralleles Arbeiten im Team abzusichern, wurde der Schnittstellenvertrag nach dem Contract-First-Prinzip in `docs/requirements-matrix.md` festgeschrieben. Er umfasst 21 Endpoints unter `/api`, darunter die neun geforderten Interaktionen (Tabelle 1), und folgt Level 2 des Richardson-Maturity-Models (RMM) (Fowler 2010). Auf dieser Stufe nutzt jeder Endpoint konkrete Ressourcen-URIs (`/api/classes`, `/api/classes/:id/students`, `/api/lessons/:id/attendance`), ordnet Operationen den HTTP-Verben GET, POST, PUT und DELETE zu und meldet Ergebnisse über Statuscodes nach RFC 9110 (Fielding/Nottingham/Reschke 2022). Erfolgreiche Antworten nutzen 200, 201 oder 204; Fehlerfälle melden 400, 401, 404 und 409 für ungültige Eingaben, fehlende Anmeldung, unbekannte Ressourcen und Duplikate. Hypermedia-Links (HATEOAS, RMM-Level 3) wurden bewusst nicht umgesetzt, weil das Frontend die URIs kennt und der Zusatznutzen den Aufwand nicht rechtfertigte.

Die Authentifizierung läuft zustandslos aus Sicht des Clients (Fielding 2000). Bei Erfolg liefern `POST /api/auth/register` und `POST /api/auth/login` ein zufälliges Token samt Benutzerprofil (Name, E-Mail, Fach) zurück. Passwörter speichert das Backend ausschließlich als scrypt-Hash mit zufälligem Salt. Alle Endpoints für Klassen, Schüler, Klassenbuch, Kalender und Termine erwarten das Token im HTTP-Header `Authorization: Bearer <token>` und weisen Anfragen ohne gültiges Token nach RFC 9110 mit Status 401 ab (Fielding/Nottingham/Reschke 2022); öffentlich sind nur Registrierung, Login und der Health-Check. Das ist bewusst streng, weil Schülerdaten und Fehlzeiten personenbezogen sind. Ein Rollenmodell gibt es nicht: Alle Benutzer sind Lehrkräfte. Alle Fehlerantworten folgen einem einheitlichen JSON-Schema (`{"error":{"message":…}}`), sodass der Client eine Meldung zuverlässig anzeigen kann.

Für größere Schülerbestände bietet `GET /api/students` serverseitige Pagination (`page`, `limit`) mit drei kombinierbaren Filtern: Teilstringsuche nach `name`, exakter Abgleich der `class` (7a bis 10c) und Filterung nach dem `status`. Neben der Trefferliste `items` enthält die Antwort die Metadaten `page`, `limit`, `total` und `totalPages`. Der Kalender bildet die zentrale Besonderheit des Vertrags: `GET /api/calendar` fasst Anwesenheitsdaten aus den Unterrichtsstunden und Termine in einer Antwort zusammen. Fehlzeiten mehrerer Stunden desselben Tages werden pro Schüler zu einem Eintrag verdichtet; optionale Filter schränken die Antwort nach Klasse, Schüler und Zeitraum ein. Mit `POST /api/appointments` legen Lehrkräfte Termine an: Mit Angabe eines Schülers entsteht ein Elternsprechtag, ohne Schüler ein Klassentermin.

# Technische Umsetzung von SchulKompass

## Mono-Repo-Architektur und Verknüpfung von Routen und Endpoints

Das Projekt liegt als Mono-Repository mit den Verzeichnissen `frontend/`, `backend/` und `docs/` vor. Die Dokumentation steht versioniert neben dem Code: Architekturbeschreibung, Code-Style-Richtlinien und die Contract-Matrix mit allen Endpoints. Ein Docker-Image bündelt beide Teile: Express liefert unter `/api` die REST-Schnittstelle und leitet alle übrigen Pfade auf das gebaute Frontend, sodass ein einziger Container auf Port 3000 genügt. Die SQLite-Datei liegt in einem Volume und überdauert Updates. Das Deployment erfolgt über die Plattform der Lehrveranstaltung per GitHub-Workflow.

Im Frontend bündelt `frontend/src/api/client.js` alle HTTP-Aufrufe in einer zentralen `request`-Funktion auf Basis der Fetch-API. Sie setzt `Accept: application/json` und bei Bedarf den Bearer-Header, fängt leere 204-Antworten ab und kapselt Fehlerstatus in einer eigenen `ApiError`-Klasse. Pro Ressource gibt es ein schmales Modul (`students.js`, `classes.js`, `lessons.js`, `calendar.js`, `auth.js`), dessen Funktionen die Views aufrufen. Tabelle 1 zeigt die Zuordnung der neun geforderten Interaktionen zu den Frontend-Routen. Die Test-Datei `endpoints.spec.js` prüft Pfade, Methoden, Header und Payloads aller Endpoints gegen den Vertrag.

Tabelle 1: Die neun geforderten API-Interaktionen und ihre Nutzung im Frontend (eigene Darstellung nach `docs/requirements-matrix.md`)

| # | Methode und Pfad | Zweck | Genutzt auf Route |
|---|---|---|---|
| 1 | `GET /api/classes` | Alle Klassen anzeigen | `/classes`, `/` (Filter) |
| 2 | `POST /api/classes` | Neue Klasse anlegen (201, 400, 401, 409) | `/classes` |
| 3 | `GET /api/classes/:id/students` | Schüler einer Klasse auflisten | `/classes`, `/` (Termin) |
| 4 | `POST /api/classes/:id/students` | Schüler hinzufügen (201, 400, 401, 404) | `/classes` |
| 5 | `DELETE /api/students/:id` | Schüler entfernen (204, 401, 404) | `/students`, `/students/:id` |
| 6 | `GET /api/lessons?classId=&date=` | Stundenplan abrufen | `/classbook` |
| 7 | `POST /api/lessons` | Klassenbuch-Eintrag erstellen | `/classbook` |
| 8 | `PUT /api/lessons/:id` | Eintrag bearbeiten | `/classbook` |
| 9 | `PUT /api/lessons/:id/attendance` | Anwesenheit erfassen | `/classbook` |

Hinweis: Weitere zwölf Endpoints (Authentifizierung, Schülerliste mit Filtern, Schülerdetail, Anlegen und Ändern von Schülern, Löschen von Klassenbuch-Einträgen, Abruf einer einzelnen Stunde, Kalender, Termine, Health-Check) ergänzen den Vertrag. `/saved`, `/profile` und `/imprint` kommen ohne eigenen Endpoint aus.

## Clientseitige Datenhaltung und Qualitätssicherung

SchulKompass enthält mehrere validierte Formulare mit mehr als drei Feldern. `StudentFormView.vue` bedient sowohl `/students/new` als auch `/students/:id/edit` (Name, Klasse, Anwesenheitsstatus, Geburtsdatum mit Prüfung gegen künftige Daten sowie optionale E-Mail). `RegisterView.vue` prüft fünf Felder inklusive Mindestpasswortlänge und Passwortabgleich. Das Terminformular im Kalender umfasst sieben Felder, die Eingabe einer Unterrichtsstunde im Klassenbuch fünf. Auf `/saved` implementiert `storage/notes.js` ein vollständiges CRUD im localStorage samt Kategoriefilter und Absicherung gegen beschädigtes JSON. Sitzung (`schulkompass.auth`) und Farbschema (`schulkompass.theme`) liegen ebenfalls im localStorage.

Das Kalender-Design entstand als eigene Komponente ohne externe Bibliothek. Das Monatsraster mit Montag als Wochenbeginn wird in `utils/calendar.js` aus lokalen Datumswerten berechnet, damit keine Zeitzonenverschiebung Einträge auf den falschen Tag legt. Kennzahlen-Schaltflächen zählen Fehltage, Krankmeldungen, Klassentermine und Elternsprechtage des Monats und dienen zugleich als Schnellfilter. Eine Tagesleiste zeigt die Einträge des gewählten Tages, Lehrkräfte legen dort Termine an. Die Raster-Navigation funktioniert per Tastatur (Pfeiltasten, Bild auf/ab), jede Tageszelle trägt ein sprechendes `aria-label`. Beim Laden verwirft die Komponente veraltete Antworten über einen Sequenzzähler, sodass schnelles Blättern zwischen Monaten keine alten Daten anzeigt.

Zentrale CSS-Variablen in `base.css` steuern Light- und Dark-Mode samt `color-scheme` und halten die WCAG-2.1-AA-Kontrastgrenzen ein: mindestens 4,5:1 für Text sowie 3,0:1 für Eingabefeldrahmen und Fokusmarkierungen (W3C 2018). Für Tastatur- und Screenreader-Bedienung enthält die Oberfläche einen Skip-Link, sichtbare `:focus-visible`-Rahmen, ARIA-Statusmeldungen (`aria-live`), `<th scope="col">` in Datentabellen und Regeln für `prefers-reduced-motion`. Alle exportierten Funktionen tragen JSDoc-Kommentare.

Die Qualitätssicherung besteht aus zwei Test-Suiten. Das Backend wird mit dem in Node.js integrierten Test-Runner `node:test` über echte HTTP-Anfragen gegen eine In-Memory-SQLite-Datenbank mit Demo-Daten geprüft: 12 Tests decken Registrierung und Login, Token-Pflicht, Schüler-CRUD, Pagination und Filter, Klassen, Klassenbuch inklusive Anwesenheit und Löschen sowie den Kalender ab und erreichen 99,6 % Line-Coverage. Die Frontend-Suite (Vitest 5.1.2, @vue/test-utils 2.6.0, jsdom 31.3.0) umfasst 19 Testdateien mit 77 bestandenen Tests und 95,6 % Line-Coverage (93,9 % Statements, 89,5 % Branches, 95,0 % Functions) (Vitest o. J.). In den View-Tests werden die API-Module durch Testdoppel ersetzt, sodass Komponenten ohne laufendes Backend prüfbar sind. Statische Prüfungen laufen über ESLint und Prettier.

# Abschließende Bewertung und Ausblick

## Bewertung des Frontend-Frameworks Vue 3

Für SchulKompass war Vue 3 eine gute Wahl. Bei dreizehn formular- und tabellenlastigen Ansichten sparen `v-model`, gekapselte SFCs und das Proxy-Reaktivitätsmodell viel Verwaltungscode für Filter-, Paginations- und Kalenderzustände. Das komplette Frontend samt Kalender und hoher Testabdeckung stand innerhalb der kurzen Projektfrist. Im Alltag half vor allem Vue Router: Über `meta.requiresAuth`, den zentralen `authGuard` und `scrollBehavior` waren Zugangskontrolle und Scroll-Verhalten an einer Stelle erledigt. Beim Fehlersuchen sparten Vite-HMR und Vitest viel Zeit, weil Änderungen sofort sichtbar und Tests in Sekundenbruchteilen ausgeführt waren. Für Seitenwechsel, Listen und Toast-Meldungen reichten die eingebauten Komponenten `<Transition>` und `<TransitionGroup>` aus.

Reibungslos lief der Bau dennoch nicht. Bei schnellen Filteränderungen in der Schülerliste und beim Monatswechsel im Kalender überschrieben verspätete asynchrone Antworten aktuellere Zustände; erst laufende Sequenzzähler (`requestSeq`) behoben diese Race-Conditions. Im Styling verstießen kontrastschwache Standardfarben für Links und Fehlertexte im Dunkelmodus sowie das veraltete `clip: rect(...)` gegen WCAG 2.1 AA und aktuelle Web-Standards; sämtliche Farben wanderten daraufhin in geprüfte Design-Tokens. Ein praktisches Hindernis war auch die Entwicklungsumgebung: Vite 8 verweigert den Start eines zweiten Entwicklungsservers im selben Projekt, und ein zunächst mit `&` gebautes Start-Skript hinterließ bei Abbruch verwaiste Prozesse, die Port 3000 und 5173 blockierten. Das Werkzeug `concurrently` startet beide Server seitdem gemeinsam und beendet sie sauber. Ein weiterer Fallstrick war ein im Browser gespeichertes, serverseitig aber ungültiges Token (etwa nach einem Datenbank-Reset): Die Oberfläche wirkte angemeldet, jede Anfrage scheiterte mit 401. Seitdem beendet der zentrale HTTP-Client bei 401 die Sitzung und leitet zum Login weiter.

Gegenüber React (Meta o. J.) sparte Vue 3 vor allem Vorlaufzeit. React hat zwar die größere Auswahl an Drittpaketen, verlangt aber frühe Festlegungen für Routing, Styling-Kapselung und Zustandsverwaltung – Abstimmungsarbeit, die bei knapper Frist ins Gewicht fällt. Angular (Google o. J.) zielt mit TypeScript-Pflicht, Dependency Injection und einem umfangreichen Formularmodul auf langlebige Unternehmensprojekte und bringt für eine kurze Laborarbeit zu viel Grundkomplexität mit. Svelte (Svelte o. J.) erzeugt ohne virtuelles DOM sehr kompakte Bündel, schied aber aus, weil im Team weniger Erfahrung damit vorlag. Als nächste Ausbaustufen im Frontend liegen ein CSV- und PDF-Export von Klassenlisten und Fehlzeiten, ein Wochenstundenplan sowie rollenabhängige Ansichten für Schulleitung und Fachlehrkräfte nahe. Für Klassenräume mit instabilem WLAN wäre außerdem ein Offline-Betrieb über IndexedDB und Service Worker sinnvoll.

## Bewertung der REST-Schnittstellentechnologie

Für den Kernumfang von SchulKompass war REST auf RMM-Level 2 eine passende Wahl. Klassen, Schüler, Stunden und Termine lassen sich direkt auf sprechende Ressourcen-URIs und HTTP-Methoden abbilden. Jeder Endpoint kann mit Standard-HTTP-Clients ohne Zusatzwerkzeuge geprüft werden, und die eindeutige Statuscode-Semantik (RFC 9110) senkte den Abstimmungsbedarf zwischen Frontend und Backend. Am meisten halfen der gemeinsame Vertrag in `docs/requirements-matrix.md` und der zentrale HTTP-Client: Änderungen an Statuswerten oder Fehlermeldungen ließen sich an einer Stelle anpassen und sofort gegen die Tests prüfen. Auch die Wahl von SQLite zahlte sich aus, weil das Team keinen Datenbankserver einrichten musste und die Datenbankdatei als Docker-Volume genügt.

Die Grenzen von REST zeigten sich beim Kalender. Der Kalender braucht Daten aus drei Quellen: Anwesenheit aus den Stunden und Termine mit Klassen- und Schülerbezug. Mit rein ressourcenorientierten Endpoints hätte der Client Klassen, Schüler, Stunden und Termine einzeln abrufen und selbst verknüpfen müssen, was bei mehreren hundert Schülern zu vielen Anfragen führt (Underfetching, N+1-Muster). Als Lösung entstand ein eigener, nach Anwendungsfall zugeschnittener Endpoint `GET /api/calendar`, der die Daten serverseitig zusammenführt. Das ist ein pragmatischer, aber kein „reiner“ REST-Entwurf: Je Ansicht entsteht ein neuer Endpoint. Weitere Stolpersteine waren Express 5, das Fehler beim Start des Servers (etwa einen belegten Port) an den Callback von `listen` übergibt statt sie zu werfen, wodurch der Server zunächst stillschweigend nicht startete, sowie das native Modul better-sqlite3, das im Docker-Image über mitgelieferte Binärdateien statt per Kompilierung eingebunden werden musste. Der Wegfall von CORS-Konfiguration durch den Vite-Proxy und die gemeinsame Auslieferung im Container machte die Architektur dagegen deutlich einfacher.

Mit GraphQL (GraphQL Foundation o. J.) wären zentrale Architekturentscheidungen anders ausgefallen. Statt 21 Ressourcen-URIs gäbe es einen einzigen Endpoint (`/graphql`), über den Queries und Mutations gegen ein typisiertes Schema laufen. Der Kalender könnte Fehlzeiten, Termine und Schülernamen in einer verschachtelten Query laden, ohne dass ein eigener Aggregations-Endpoint nötig wäre, und der Client erhielte genau die benötigten Felder. Dafür gingen direkte HTTP-Statuscodes und URI-basiertes Caching verloren, weil GraphQL-Antworten regulär mit 200 zurückkehren und Fehler im `errors`-Feld melden. Serverseitig wären statt einfacher Express-Routen eine Schema-Definition, Resolver und ein Batching-Mechanismus gegen datenbankseitige N+1-Abfragen nötig gewesen. Für das kompakte Domänenmodell von SchulKompass und ein Team ohne GraphQL-Erfahrung wog der geringere Infrastrukturaufwand von REST schwerer als die höhere Abfrageflexibilität.

Als Ausbau der Schnittstelle bieten sich mehrere Schritte an. Die Sitzungen laufen derzeit nicht ab, und es gibt nur Lehrkräfte ohne Rollenmodell. Natürliche Erweiterungen wären Zugänge für Schüler und Eltern mit eingeschränkter Sicht (nur eigene Fehltage und Elternsprechtage) sowie ein Sekretariat mit eigenen Rechten. Für den Schulbetrieb wären zudem ablaufende Tokens und die Anbindung an OAuth 2.0 bzw. OpenID Connect (OIDC) mit schulischen Identitätsanbietern nötig. Ferner ließen sich die Antworten über HATEOAS-Links auf RMM-Level 3 heben, alle Schemata samt Fehlercodes in einer OpenAPI-Spezifikation für automatisierte Vertragstests festhalten und die SQLite-Datei bei steigender Nutzerzahl durch einen Datenbankserver wie PostgreSQL ersetzen.

# Literaturverzeichnis {.unnumbered}

Fielding, Roy Thomas (2000): Architectural Styles and the Design of Network-based Software Architectures. Dissertation, University of California, Irvine.

Fielding, Roy Thomas / Nottingham, Mark / Reschke, Julian (2022): HTTP Semantics. RFC 9110 (STD 97), Internet Engineering Task Force (IETF), Juni 2022.

W3C (2018): Web Content Accessibility Guidelines (WCAG) 2.1. W3C Recommendation, 5. Juni 2018, World Wide Web Consortium.

# Internetquellenverzeichnis {.unnumbered}

Express (o. J.): Offizielle Dokumentation zu Express, https://expressjs.com/ [Abruf: 2026-12-20].

Fowler, Martin (2010): Richardson Maturity Model, 18. März 2010, https://martinfowler.com/articles/richardsonMaturityModel.html [Abruf: 2026-12-20].

Google (o. J.): Offizielle Dokumentation zu Angular, https://angular.dev/ [Abruf: 2026-12-20].

GraphQL Foundation (o. J.): GraphQL Specification, https://spec.graphql.org/ [Abruf: 2026-12-20].

MDN (o. J.): MDN Web Docs – Web Storage API, https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API [Abruf: 2026-12-20].

Meta (o. J.): Offizielle Dokumentation zu React, https://react.dev/ [Abruf: 2026-12-20].

Node.js (o. J.): Node.js Documentation – Modules: TypeScript, https://nodejs.org/api/typescript.html [Abruf: 2026-12-20].

SQLite (o. J.): Offizielle Dokumentation zu SQLite, https://www.sqlite.org/docs.html [Abruf: 2026-12-20].

Svelte (o. J.): Offizielle Dokumentation zu Svelte, https://svelte.dev/ [Abruf: 2026-12-20].

Vite (o. J.): Offizielle Dokumentation zu Vite, https://vite.dev/ [Abruf: 2026-12-20].

Vitest (o. J.): Offizielle Dokumentation zu Vitest, https://vitest.dev/ [Abruf: 2026-12-20].

Vue.js (o. J.): Offizielle Dokumentation zu Vue.js, https://vuejs.org/ [Abruf: 2026-12-20].

Vue Router (o. J.): Offizielle Dokumentation zu Vue Router, https://router.vuejs.org/ [Abruf: 2026-12-20].

# Ehrenwörtliche Erklärung {.unnumbered}

Hiermit versichern wir, dass wir die vorliegende Arbeit in allen Teilen selbstständig angefertigt und keine anderen als die in der Arbeit angegebenen Quellen und Hilfsmittel benutzt haben, und dass die Arbeit in gleicher oder ähnlicher Form in noch keiner anderen Prüfung vorgelegen hat. Sämtliche wörtlichen oder sinngemäßen Übernahmen und Zitate sowie alle Abschnitte, die mithilfe von KI-basierten Tools entworfen, verfasst und/oder bearbeitet wurden, sind kenntlich gemacht und nachgewiesen.

[KONKRETISIEREN: Falls KI-basierte Hilfsmittel eingesetzt wurden, folgenden Satz der HWR-Vorlage beibehalten und ein KI-Verzeichnis als Anhang ergänzen; andernfalls streichen: „Im Anhang unserer Arbeit haben wir sämtliche KI-basierten Hilfsmittel angegeben. Diese sind mit Produktnamen und formulierten Eingaben (Prompts) in einem KI-Verzeichnis ausgewiesen.“]

Wir sind uns bewusst, dass die Verwendung von Texten oder anderen Inhalten und Produkten, die durch KI-basierte Tools generiert wurden, keine Garantie für deren Qualität darstellt. Wir verantworten die Übernahme jeglicher von uns verwendeter maschinell generierter Passagen vollumfänglich selbst und tragen die Verantwortung für eventuell durch die KI generierte fehlerhafte oder verzerrte Inhalte, fehlerhafte Referenzen, Verstöße gegen das Datenschutz- und Urheberrecht oder Plagiate.

Berlin, den 20. Dezember 2026

\
\
\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_ Anes Rebahi  
\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_ Friedrich Graetz  
\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_ Amir Al-Yusufi
