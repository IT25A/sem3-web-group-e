// src/routes/students.routes.ts
import { Router } from "express";
import { Datenbank } from "../datenbank";

export const studentsRouter = Router();

// Nr. 3: GET /api/classes/:id/students
studentsRouter.get("/classes/:id/students", (req, res) => {
  const classId = req.params.id;
  const students = Datenbank.class.getStudents(classId);
  res.json(students);
});

// Nr. 4: POST /api/classes/:id/students
studentsRouter.post("/classes/:id/students", (req, res) => {
  const classId = req.params.id;
  const { name } = req.body ?? {};

  if (!name || typeof name !== "string") {
    return res.status(400).json({ error: "Feld 'name' wird benötigt." });
  }

  const created = Datenbank.class.addStudent(classId, { name });
  return res.status(201).json(created);
});

// Nr. 5: DELETE /api/students/:id
studentsRouter.delete("/students/:id", (req, res) => {
  const studentId = req.params.id;
  const deleted = Datenbank.class.removeStudent(studentId);

  if (!deleted) {
    return res
      .status(404)
      .json({ error: `Schüler ${studentId} nicht gefunden.` });
  }

  return res.status(204).send();
});
