import { Router } from 'express'
import { requireAuth } from '../auth.ts'
import { notFound, parseId } from '../errors.ts'
import type { StudentsRepo } from '../studentsRepo.ts'
import type { Db } from '../types.ts'
import { parseEntry, parsePagination, parseStudent, queryString } from '../validation.ts'

/**
 * Router für Schüler (`/api/students`): Liste mit Pagination und Filtern, Detail, CRUD, Einträge, Statistik.
 * @param db Datenbank
 * @param repo Schüler-Repository
 * @returns Konfigurierter Router
 */
export function studentsRouter(db: Db, repo: StudentsRepo): Router {
  const router = Router()
  const writeAccess = requireAuth(db, ['Lehrer', 'Sekretariat'])

  // GET /api/students/stats – muss vor /:id registriert sein.
  router.get('/stats', (_req, res) => {
    res.json(repo.stats())
  })

  // GET /api/students?page&limit&class&name&status
  router.get('/', (req, res) => {
    const filter = {
      class: queryString(req.query.class),
      name: queryString(req.query.name),
      status: queryString(req.query.status),
    }
    res.json(repo.list(filter, parsePagination(req.query)))
  })

  // GET /api/students/:id – Schüler inkl. Einträgen und Fehlzeiten.
  router.get('/:id', (req, res) => {
    res.json(repo.get(parseId(req.params.id)))
  })

  // POST /api/students – die Klasse wird über ihren Namen (`class`) angegeben.
  router.post('/', writeAccess, (req, res) => {
    const data = parseStudent(req.body)
    const student = repo.create(repo.resolveClassId(data.class), data)
    res.status(201).location(`/api/students/${student.id}`).json(student)
  })

  // PUT /api/students/:id
  router.put('/:id', writeAccess, (req, res) => {
    const id = parseId(req.params.id)
    const data = parseStudent(req.body)
    res.json(repo.update(id, repo.resolveClassId(data.class), data))
  })

  // DELETE /api/students/:id
  router.delete('/:id', writeAccess, (req, res) => {
    repo.remove(parseId(req.params.id))
    res.status(204).end()
  })

  // POST /api/students/:id/entries – Fehlzeit, Note oder Bemerkung.
  router.post('/:id/entries', writeAccess, (req, res) => {
    const id = parseId(req.params.id)
    if (!db.prepare('SELECT 1 FROM students WHERE id = ?').get(id)) throw notFound()
    res.status(201).json(repo.addEntry(id, parseEntry(req.body)))
  })

  return router
}
