import { Router } from 'express'
import { fail, idParam, requireLogin, text } from '../util.ts'
import type { Db } from '../util.ts'
import { createStudent, listStudents, paging } from './students.ts'

/** Klassen (`/api/classes`) und ihre Schüler. Schreiben nur mit Login. */
export function classesRouter(db: Db): Router {
  const router = Router()
  const login = requireLogin(db)
  const requireClass = (value: unknown): number => {
    const id = idParam(value)
    return db.prepare('SELECT 1 FROM classes WHERE id = ?').get(id) ? id : fail(404, 'Klasse nicht gefunden.')
  }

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

  router.post('/', login, (req, res) => {
    const name = text(req.body?.name).toLowerCase()
    if (!name) fail(400, 'Klassenname ist erforderlich (z. B. 7a).')
    if (db.prepare('SELECT 1 FROM classes WHERE name = ?').get(name)) fail(409, `Klasse ${name} existiert bereits.`)
    const { lastInsertRowid } = db.prepare('INSERT INTO classes (name) VALUES (?)').run(name)
    res.status(201).json({ id: Number(lastInsertRowid), name, studentCount: 0 })
  })

  router.get('/:id/students', (req, res) => {
    const classId = requireClass(req.params.id)
    res.json(listStudents(db, { classId, name: text(req.query.name), status: text(req.query.status) }, paging(req.query, 100)))
  })

  router.post('/:id/students', login, (req, res) => {
    res.status(201).json(createStudent(db, requireClass(req.params.id), req.body))
  })

  return router
}
