## Beschreibung
<!-- Was wurde geändert und warum? Verweis auf Unterseite / Endpoint (z. B. Endpoint #3, Route /students). -->

## Änderungstyp
- [ ] `feat` (neues Feature / Endpoint / Unterseite)
- [ ] `fix` (Fehlerbehebung)
- [ ] `docs` (Dokumentation / wissenschaftlicher Text)
- [ ] `test` (Automatisierte Tests)
- [ ] `chore` (Konfiguration / Refactoring)

## Prüfungs-Checkliste (vor Merge in `main` abhaken)
- [ ] **Doc-Kommentare:** Alle neuen/geänderten `public`-Funktionen haben einen JSDoc-/TSDoc-Kommentar.
- [ ] **Standards:** Keine deprecated HTML-/CSS-/JS-APIs verwendet; neues HTML ist W3C-valide.
- [ ] **Contract & Kombi-Regel:** Neue/geänderte API-Endpoints sind in `docs/requirements-matrix.md` dokumentiert **und** werden im Frontend aufgerufen.
- [ ] **Tests & Coverage:** Bestehende und neue automatisierte Tests laufen grün (Ziel: ≥ 30 % Line-Coverage).
- [ ] **Browser-Check:** Änderungen in Chrome **und** einem zweiten Browser (Firefox oder Edge) getestet (keine Konsolenfehler).
