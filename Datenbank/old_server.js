import express from "express";
import Database from "better-sqlite3";

const app = express();
const db = new Database("Klassenbuch.db");

app.use(express.json());
app.use(express.static("public"));

// 1) Alle Klassen anzeigen
app.get("/api/klassen", (req, res) => {
  const classes = db.prepare(`
    SELECT klassen_id, bezeichnung
    FROM klassen
    ORDER BY bezeichnung
  `).all();

  res.json(classes);
});

// 2) Neue Klasse anlegen
app.post("/api/klassen", (req, res) => {
  const { bezeichnung } = req.body;
  const result = db.prepare(`
    INSERT INTO klassen (bezeichnung)
    VALUES (?)
  `).run(bezeichnung);

  res.json({ klassen_id: result.lastInsertRowid, bezeichnung });
});

// Schueler mit Klassen 
app.get("/api/schueler", (req, res) => {
  const schueler = db.prepare(`
    SELECT s.schueler_id, s.vorname, s.nachname, k.bezeichnung
    FROM schueler AS s
    JOIN klassen AS k ON k.klassen_id = s.klassen_id
    ORDER BY k.bezeichnung, s.nachname
  `).all();

  res.json(schueler);
});

// Noten, Schueler und Fächer
app.get("/api/noten", (req, res) => {
    const noten = db.prepare(`
        Select s.vorname, s.nachname, f.fachname, n.note, n.datum
        FROM noten AS n
        JOIN schueler AS s ON s.schueler_id = n.schueler_id
        JOIN faecher AS f ON f.fach_id = n.fach_id
        ORDER BY s.nachname, f.fachname, n.datum
    `).all();

    res.json(noten);
});

// Eltern vom Schueler
app.get("/api/eltern", (req, res) => {
  const eltern = db.prepare(`
    SELECT
      s.vorname AS schueler_vorname,
      s.nachname AS schueler_nachname,
      e.vorname AS eltern_vorname,
      e.nachname AS eltern_nachname,
      e.email,
      se.beziehung
    FROM schueler_eltern AS se
    JOIN schueler AS s ON s.schueler_id = se.schueler_id
    JOIN eltern AS e ON e.eltern_id = se.eltern_id
    ORDER BY s.nachname, e.nachname
  `).all();

  res.json(eltern);
});
app.listen(3000, () => {
  console.log("Server läuft unter http://localhost:3000");
});
