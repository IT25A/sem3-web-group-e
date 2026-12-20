// src/routes/students.routes.ts
import express from "express";
import { db } from "../data/Klassenbuch.db";
import Database from "better-sqlite3/linuxmusl-arm64";

export const teachersRouter = express.Router();
const db = new Database("Klassenbuch.db");

teachersRouter.use(express.json());
teachersRouter.use(express.static("public"));

// Nr. 2: Neue Klasse anlegen

teachersRouter.post("/api/classes", (req, res) => {
  const { bezeichnung } = req.body;
  const result = db
    .prepare(
      `
      INSERT INTO klassen (bezeichnung)
      VALUES (?)
    `,
    )
    .run(bezeichnung);

  res.json({ klassen_id: result.lastInsertRowid });
});

// Nr. 4: Neue Schüler hinzufügen


teachersRouter.post("/api/students", (req, res) => {
  const { vorname, nachname, klasse_id } = req.body;
  const result = db
    .prepare(
      `
      INSERT INTO schueler (vorname, nachname, klasse_id)
      VALUES (?, ?, ?)
    `,
    )
    .run(vorname, nachname, klasse_id);

  res.json({ schueler_id: result.lastInsertRowid });
});

// Nr. 5: 
