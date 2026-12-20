import { Router } from 'express'
import { fail, idParam, isValidEmail, isValidIsoDate, requireLogin, text } from '../util.ts'
import type { Db } from '../util.ts'

/** Zulässige Anwesenheitswerte eines Schülers. */
const STATUSES = ['anwesend', 'krank', 'entschuldigt', 'unentschuldigt']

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
  if (filter.class) add('c.name = ?', filter.class.toLowerCase())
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
  if (!isValidIsoDate(data.birthdate)) {
    fail(400, 'Geburtsdatum muss ein gültiges Datum im Format YYYY-MM-DD sein.')
  }
  if (data.email && !isValidEmail(data.email)) {
    fail(400, 'Bitte eine gültige E-Mail-Adresse angeben.')
  }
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

/** Schüler-CRUD (`/api/students`). Alle Endpoints verlangen eine angemeldete Lehrkraft (Bearer-Token). */
export function studentsRouter(db: Db): Router {
  const router = Router()
  router.use(requireLogin(db))
  const classIdOf = (name: unknown) => {
    const raw = text(name)
    return (
      (db.prepare('SELECT id FROM classes WHERE name = ?').get(raw.toLowerCase()) as { id: number } | undefined)?.id ??
      fail(400, `Klasse "${raw}" existiert nicht.`)
    )
  }

  /** GET /api/students – Pagination (`page`, `limit`) und drei kombinierbare Filter (`name` als Teilstring, `class`, `status`). Antwort 200 `{items, page, limit, total, totalPages}`; 401 ohne Login. */
  router.get('/', (req, res) => {
    const q = req.query
    res.json(listStudents(db, { class: text(q.class), name: text(q.name), status: text(q.status) }, paging(q)))
  })

  /** GET /api/students/:id – Schüler mit `absences` (Fehltage aus dem Klassenbuch). Antwort 200; 401 ohne Login, 404 bei unbekannter ID. */
  router.get('/:id', (req, res) => {
    const id = idParam(req.params.id)
    const student = db.prepare(`${SELECT} WHERE s.id = ?`).get(id)
    if (!student) fail(404, 'Schüler nicht gefunden.')
    const absences = db
      .prepare(
        `SELECT l.date, l.period, l.subject, a.status, a.note FROM attendance a JOIN lessons l ON l.id = a.lesson_id
         WHERE a.student_id = ? AND a.status != 'anwesend' ORDER BY l.date DESC, l.period`,
      )
      .all(id)
    res.json({ ...student, absences })
  })

  /** POST /api/students – legt einen Schüler an (`name`, `class`, `birthdate`, `email?`, `status?`). Antwort 201; 400 bei ungültigen Daten oder unbekannter Klasse, 401 ohne Login. */
  router.post('/', (req, res) => {
    const student = createStudent(db, classIdOf(req.body?.class), req.body) as { id: number }
    res.status(201).location(`/api/students/${student.id}`).json(student)
  })

  /** PUT /api/students/:id – ändert alle Felder eines Schülers. Antwort 200; 400 bei ungültigen Daten, 401 ohne Login, 404 bei unbekannter ID. */
  router.put('/:id', (req, res) => {
    const id = idParam(req.params.id)
    const s = studentBody(req.body)
    const classId = classIdOf(req.body?.class)
    const result = db
      .prepare('UPDATE students SET name = ?, class_id = ?, birthdate = ?, email = ?, status = ? WHERE id = ?')
      .run(s.name, classId, s.birthdate, s.email, s.status, id)
    if (!result.changes) fail(404, 'Schüler nicht gefunden.')
    res.json(db.prepare(`${SELECT} WHERE s.id = ?`).get(id))
  })

  /** DELETE /api/students/:id – löscht den Schüler samt Anwesenheit (CASCADE). Antwort 204; 401 ohne Login, 404 bei unbekannter ID. */
  router.delete('/:id', (req, res) => {
    if (!db.prepare('DELETE FROM students WHERE id = ?').run(idParam(req.params.id)).changes) {
      fail(404, 'Schüler nicht gefunden.')
    }
    res.status(204).end()
  })

  return router
}

export { STATUSES }
