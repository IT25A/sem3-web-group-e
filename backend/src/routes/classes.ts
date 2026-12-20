import { Router } from 'express'
import { fail, idParam, requireLogin, text } from '../util.ts'
import type { Db } from '../util.ts'
import { createStudent, listStudents, paging } from './students.ts'

/** Klassen (`/api/classes`) und ihre Schüler. Alle Endpoints verlangen eine angemeldete Lehrkraft. */
export function classesRouter(db: Db): Router {
  const router = Router()
  router.use(requireLogin(db))
  const requireClass = (value: unknown): number => {
    const id = idParam(value)
    return db.prepare('SELECT 1 FROM classes WHERE id = ?').get(id) ? id : fail(404, 'Klasse nicht gefunden.')
  }

  /** GET /api/classes – alle Klassen mit Schülerzahl (`studentCount`), natürlich sortiert (7a … 10c). Antwort 200; 401 ohne Login. */
  router.get('/', (_req, res) => {
    res.json(
      db
        .prepare(
          `SELECT c.id, c.name, COUNT(s.id) AS studentCount FROM classes c
           LEFT JOIN students s ON s.class_id = c.id GROUP BY c.id ORDER BY CAST(c.name AS INTEGER), c.name`,
        )
        .all(),
    )
  })

  /** POST /api/classes – legt eine Klasse an (Body `name`, z. B. `7d`). Antwort 201; 400 ohne Namen, 401 ohne Login, 409 bei Duplikat. */
  router.post('/', (req, res) => {
    const name = text(req.body?.name).toLowerCase()
    if (!name) fail(400, 'Klassenname ist erforderlich (z. B. 7a).')
    if (db.prepare('SELECT 1 FROM classes WHERE name = ?').get(name)) fail(409, `Klasse ${name} existiert bereits.`)
    const { lastInsertRowid } = db.prepare('INSERT INTO classes (name) VALUES (?)').run(name)
    res.status(201).json({ id: Number(lastInsertRowid), name, studentCount: 0 })
  })

  /** GET /api/classes/:id/students – paginierte Schülerliste einer Klasse (Query `page`, `limit`, `name`, `status`). Antwort 200; 401 ohne Login, 404 bei unbekannter Klasse. */
  router.get('/:id/students', (req, res) => {
    const classId = requireClass(req.params.id)
    res.json(listStudents(db, { classId, name: text(req.query.name), status: text(req.query.status) }, paging(req.query, 100)))
  })

  /** POST /api/classes/:id/students – legt einen Schüler direkt in dieser Klasse an. Antwort 201; 400 bei ungültigen Daten, 401 ohne Login, 404 bei unbekannter Klasse. */
  router.post('/:id/students', (req, res) => {
    res.status(201).json(createStudent(db, requireClass(req.params.id), req.body))
  })

  return router
}
