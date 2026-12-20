import { Router } from 'express'
import { fail, idParam, requireLogin, text } from '../util.ts'
import type { Db } from '../util.ts'

const STATUSES = ['anwesend', 'krank', 'entschuldigt', 'unentschuldigt']
const ENTRY_TYPES = ['Fehlzeit', 'Note', 'Bemerkung']

const SELECT = `SELECT s.id, s.name, c.name AS class, s.class_id AS classId, s.birthdate, s.email, s.status
                FROM students s JOIN classes c ON c.id = s.class_id`

/** Liest `page`/`limit` aus der Query (Standard 1 und `fallback`, Maximum 100). */
export function paging(query: Record<string, unknown>, fallback = 10) {
  const page = Math.max(1, Math.trunc(Number(query.page)) || 1)
  const limit = Math.min(100, Math.max(1, Math.trunc(Number(query.limit)) || fallback))
  return { page, limit }
}

/** Schülerliste mit Pagination und Filtern (Klasse, Name, Status); wird auch von `/classes/:id/students` genutzt. */
export function listStudents(
  db: Db,
  filter: { classId?: number; class?: string; name?: string; status?: string },
  { page, limit }: { page: number; limit: number },
) {
  const where: string[] = []
  const args: (string | number)[] = []
  const add = (sql: string, value: string | number) => {
    where.push(sql)
    args.push(value)
  }
  if (filter.classId) add('s.class_id = ?', filter.classId)
  if (filter.class) add('c.name = ?', filter.class)
  if (filter.status) add('s.status = ?', filter.status)
  if (filter.name) add('instr(fold(s.name), ?) > 0', filter.name.toLowerCase())
  const clause = where.length ? ` WHERE ${where.join(' AND ')}` : ''
  const { total } = db
    .prepare(`SELECT COUNT(*) AS total FROM students s JOIN classes c ON c.id = s.class_id${clause}`)
    .get(...args) as { total: number }
  const items = db.prepare(`${SELECT}${clause} ORDER BY s.id LIMIT ? OFFSET ?`).all(...args, limit, (page - 1) * limit)
  return { items, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
}

/** Prüft den Body eines Schülers und gibt die bereinigten Felder zurück. */
function studentBody(body: Record<string, unknown> | undefined) {
  const data = {
    name: text(body?.name),
    birthdate: text(body?.birthdate),
    email: text(body?.email),
    status: text(body?.status) || 'anwesend',
  }
  if (!data.name || !data.birthdate) fail(400, 'Name und Geburtsdatum sind erforderlich.')
  if (!STATUSES.includes(data.status)) fail(400, `Status muss einer von ${STATUSES.join(', ')} sein.`)
  return data
}

/** Legt einen Schüler in der Klasse an und gibt ihn zurück (auch für `POST /classes/:id/students`). */
export function createStudent(db: Db, classId: number, body: Record<string, unknown> | undefined) {
  const s = studentBody(body)
  const { lastInsertRowid } = db
    .prepare('INSERT INTO students (name, class_id, birthdate, email, status) VALUES (?, ?, ?, ?, ?)')
    .run(s.name, classId, s.birthdate, s.email, s.status)
  return db.prepare(`${SELECT} WHERE s.id = ?`).get(lastInsertRowid)
}

/** Schüler-CRUD, Einträge und Statistik (`/api/students`). Schreiben nur mit Login. */
export function studentsRouter(db: Db): Router {
  const router = Router()
  const login = requireLogin(db)
  const classIdOf = (name: unknown) =>
    (db.prepare('SELECT id FROM classes WHERE name = ?').get(text(name)) as { id: number } | undefined)?.id ??
    fail(400, `Klasse "${text(name)}" existiert nicht.`)

  // Muss vor /:id stehen.
  router.get('/stats', (_req, res) => {
    const perClass: Record<string, number> = {}
    const classRows = db
      .prepare(
        `SELECT c.name, COUNT(*) AS n FROM students s JOIN classes c ON c.id = s.class_id
         GROUP BY c.id ORDER BY CAST(c.name AS INTEGER), c.name`,
      )
      .all() as { name: string; n: number }[]
    for (const row of classRows) perClass[row.name] = row.n
    const perStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]))
    for (const row of db.prepare('SELECT status, COUNT(*) AS n FROM students GROUP BY status').all() as { status: string; n: number }[]) {
      perStatus[row.status] = row.n
    }
    const total = Object.values(perClass).reduce((sum, n) => sum + n, 0)
    res.json({
      total,
      notPresent: total - (perStatus.anwesend ?? 0),
      perClass,
      perStatus,
      latest: db.prepare(`${SELECT} ORDER BY s.id DESC LIMIT 5`).all(),
    })
  })

  router.get('/', (req, res) => {
    const q = req.query
    res.json(listStudents(db, { class: text(q.class), name: text(q.name), status: text(q.status) }, paging(q)))
  })

  router.get('/:id', (req, res) => {
    const id = idParam(req.params.id)
    const student = db.prepare(`${SELECT} WHERE s.id = ?`).get(id)
    if (!student) fail(404, 'Schüler nicht gefunden.')
    const entries = db.prepare('SELECT id, type, date, note FROM entries WHERE student_id = ? ORDER BY date, id').all(id)
    const absences = db
      .prepare(
        `SELECT l.date, l.period, l.subject, a.status, a.note FROM attendance a JOIN lessons l ON l.id = a.lesson_id
         WHERE a.student_id = ? AND a.status != 'anwesend' ORDER BY l.date DESC, l.period`,
      )
      .all(id)
    res.json({ ...student, entries, absences })
  })

  router.post('/', login, (req, res) => {
    const student = createStudent(db, classIdOf(req.body?.class), req.body) as { id: number }
    res.status(201).location(`/api/students/${student.id}`).json(student)
  })

  router.put('/:id', login, (req, res) => {
    const id = idParam(req.params.id)
    const s = studentBody(req.body)
    const classId = classIdOf(req.body?.class)
    const result = db
      .prepare('UPDATE students SET name = ?, class_id = ?, birthdate = ?, email = ?, status = ? WHERE id = ?')
      .run(s.name, classId, s.birthdate, s.email, s.status, id)
    if (!result.changes) fail(404, 'Schüler nicht gefunden.')
    res.json(db.prepare(`${SELECT} WHERE s.id = ?`).get(id))
  })

  router.delete('/:id', login, (req, res) => {
    if (!db.prepare('DELETE FROM students WHERE id = ?').run(idParam(req.params.id)).changes) {
      fail(404, 'Schüler nicht gefunden.')
    }
    res.status(204).end()
  })

  router.post('/:id/entries', login, (req, res) => {
    const id = idParam(req.params.id)
    if (!db.prepare('SELECT 1 FROM students WHERE id = ?').get(id)) fail(404, 'Schüler nicht gefunden.')
    const entry = { type: text(req.body?.type), date: text(req.body?.date), note: text(req.body?.note) }
    if (!ENTRY_TYPES.includes(entry.type)) fail(400, `Typ muss einer von ${ENTRY_TYPES.join(', ')} sein.`)
    if (!entry.date || !entry.note) fail(400, 'Datum und Notiz sind erforderlich.')
    const { lastInsertRowid } = db
      .prepare('INSERT INTO entries (student_id, type, date, note) VALUES (?, ?, ?, ?)')
      .run(id, entry.type, entry.date, entry.note)
    res.status(201).json({ id: Number(lastInsertRowid), ...entry })
  })

  return router
}

export { STATUSES }
