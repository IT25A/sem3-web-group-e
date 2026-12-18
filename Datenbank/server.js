import express from "express";
import Database from "better-sqlite3";

const app = express();
const db = new Database("klassenbuch.db");

app.use(express.json());
app.use(express.static("public"));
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

app.listen(3000, () => {
  console.log("Server läuft unter http://localhost:3000");
});
