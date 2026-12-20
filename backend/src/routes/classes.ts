import { Router } from 'express'
import { requireAuth } from '../auth.ts'
import { HttpError, notFound, parseId } from '../errors.ts'
import type { StudentsRepo } from '../studentsRepo.ts'
import type { ClassInfo, Db } from '../types.ts'
import { parseClass, parsePagination, parseStudent, queryString } from '../validation.ts'

const CLASS_SELECT = `
  SELECT c.id, c.name, COUNT(s.id) AS studentCount
  FROM classes c LEFT JOIN students s ON s.class_id = c.id`

/**
 * Router für Klassen (`/api/classes`): Klassen verwalten und Schüler einer Klasse auflisten/hinzufügen.
 * @param db Datenbank
 * @param repo Schüler-Repository
 * @returns Konfigurierter Router
 */
export function classesRouter(db: Db, repo: StudentsRepo): Router {
  const router = Router()
  const writeAccess = requireAuth(db, ['Lehrer', 'Sekretariat'])
  const findClass = db.prepare(`${CLASS_SELECT} WHERE c.id = ? GROUP BY c.id`)

  const requireClass = (id: number): ClassInfo => {
    const found = findClass.get(id) as ClassInfo | undefined
    if (!found) throw notFound('Klasse nicht gefunden')
    return found
  }

  // GET /api/classes – alle Klassen mit Schülerzahl (nach Jahrgang sortiert).
  router.get('/', (_req, res) => {
    res.json(
      db.prepare(`${CLASS_SELECT} GROUP BY c.id ORDER BY CAST(c.name AS INTEGER), c.name`).all(),
    )
  })

  // POST /api/classes – neue Klasse, z. B. { "name": "7d" }.
  router.post('/', writeAccess, (req, res) => {
    const { name } = parseClass(req.body)
    if (db.prepare('SELECT 1 FROM classes WHERE name = ?').get(name)) {
      throw new HttpError(409, 'CLASS_EXISTS', `Klasse ${name} existiert bereits.`)
    }
    const { lastInsertRowid } = db.prepare('INSERT INTO classes (name) VALUES (?)').run(name)
    res
      .status(201)
      .location(`/api/classes/${lastInsertRowid}`)
      .json({ id: Number(lastInsertRowid), name, studentCount: 0 })
  })

  // DELETE /api/classes/:id – nur leere Klassen; Unterrichtsstunden werden mitgelöscht.
  router.delete('/:id', writeAccess, (req, res) => {
    const found = requireClass(parseId(req.params.id))
    if (found.studentCount > 0) {
      throw new HttpError(409, 'CLASS_NOT_EMPTY', 'Klasse enthält noch Schüler.')
    }
    db.prepare('DELETE FROM classes WHERE id = ?').run(found.id)
    res.status(204).end()
  })

  // GET /api/classes/:id/students – Schüler einer Klasse (paginiert, Standard: 100 pro Seite).
  router.get('/:id/students', (req, res) => {
    const classId = requireClass(parseId(req.params.id)).id
    const filter = {
      classId,
      name: queryString(req.query.name),
      status: queryString(req.query.status),
    }
    res.json(repo.list(filter, parsePagination(req.query, 100)))
  })

  // POST /api/classes/:id/students – Schüler in dieser Klasse anlegen.
  router.post('/:id/students', writeAccess, (req, res) => {
    const classId = requireClass(parseId(req.params.id)).id
    const student = repo.create(classId, parseStudent(req.body, { requireClass: false }))
    res.status(201).location(`/api/students/${student.id}`).json(student)
  })

  return router
}
