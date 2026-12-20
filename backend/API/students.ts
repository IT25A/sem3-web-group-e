// src/routes/students.routes.ts
import express from "express";
import { db } from "../data/Klassenbuch.db";
import Database from "better-sqlite3/linuxmusl-arm64";

export const studentsRouter = express.Router();
const db = new Database("Klassenbuch.db");


studentsRouter.use(express.json());
studentsRouter.use(express.static("public"));

// Nr. 10: Klassenbucheintrag einsehen

studentsRouter.get("/api/entry?studentId=:studentId&date=:date", (req, res) => {
  const studentId = req.query.studentId as string;
  const date = req.query.date as string;
  const entry = db
    .prepare(
      `
      SELECT *
      FROM klassenbuch
      WHERE schueler_id = ? AND datum = ?
    `,
    )
    .all(studentId, date);

  res.json(entry);
});

// Nr. 11: Fehltage einsehen

studentsRouter.get("/api/absences?studentId=:studentId&date=:date", (req, res) => {
  const studentId = req.query.studentId as string;
  const date = req.query.date as string;
  const absences = db
    .prepare(
      `
      SELECT *
      FROM abwesenheiten
      WHERE schueler_id = ? AND datum = ?
    `,
    )
    .all(studentId, date);

  res.json(absences);
});