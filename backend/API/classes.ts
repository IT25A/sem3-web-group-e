// src/routes/students.routes.ts
import express from "express";
import { db } from "../data/Klassenbuch.db";
import Database from "better-sqlite3/linuxmusl-arm64";

// classRouter for handling class-related routes

export const classRouter = express.Router();
const db = new Database("Klassenbuch.db");


classRouter.use(express.json());
classRouter.use(express.static("public"));

// Nr. 1: Alle Klassen anzeigen
classRouter.get("/api/classes", (req, res) => {
 const classes = db
  .prepare(
     `
    SELECT klassen_id, bezeichnung
    FROM klassen
    ORDER BY bezeichnung
  `,
   )
   .all();

 res.json(classes);
});

// Nr. 2: Alle Schüler einer Klasse anzeigen
classRouter.get("/api/classes/students", (req, res) => {
  const className = req.query.class as string;
  const students = db
    .prepare(
      `
      SELECT schueler_id, name
      FROM schueler
      WHERE klassen_id = (SELECT klassen_id FROM klassen WHERE bezeichnung = ?)
      ORDER BY name
    `,
    )
    .all(className);

  res.json(students);
});

// Nr. 5: Unterrichtsstunden abrufene

classRouter.get("/api/lessons?classId=:classId&date=:date", (req, res) => {
  const classId = req.query.classId as string;
  const date = req.query.date as string;
  const lessons = db
    .prepare(
      `
      SELECT *
      FROM unterrichtsstunden
      WHERE klassen_id = ? AND datum = ?
    `,
    )
    .all(classId, date);

  res.json(lessons);
});

