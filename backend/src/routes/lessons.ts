import { Router } from 'express'
import { fail, idParam, isValidIsoDate, requireLogin, text } from '../util.ts'
import type { Db } from '../util.ts'
import { STATUSES } from './students.ts'

const SELECT = `SELECT l.id, l.class_id AS classId, c.name AS className, u.name AS teacher,
                       l.subject, l.date, l.period, l.topic, l.homework
                FROM lessons l JOIN classes c ON c.id = l.class_id LEFT JOIN users u ON u.id = l.teacher_id`

/** Prüft den Body einer Stunde (Fach, Datum, Thema Pflicht) und gibt die bereinigten Felder zurück. */
function lessonBody(body: Record<string, unknown> | undefined) {
  const rawPeriod = body?.period
  const period = rawPeriod === undefined || rawPeriod === null || rawPeriod === '' ? 1 : Number(rawPeriod)
  const lesson = {
    subject: text(body?.subject),
    date: text(body?.date),
    period,
    topic: text(body?.topic),
    homework: text(body?.homework),
  }
  if (!lesson.subject || !lesson.date || !lesson.topic) fail(400, 'Fach, Datum und Thema sind erforderlich.')
  if (!isValidIsoDate(lesson.date)) fail(400, 'Datum muss ein gültiges Datum im Format YYYY-MM-DD sein.')
  if (!Number.isInteger(lesson.period) || lesson.period < 1 || lesson.period > 10) {
    fail(400, 'Stunde muss eine ganze Zahl zwischen 1 und 10 sein.')
  }
  return lesson
}

/** Klassenbuch (`/api/lessons`) mit Anwesenheit pro Stunde. Alle Endpoints verlangen eine angemeldete Lehrkraft. */
export function lessonsRouter(db: Db): Router {
  const router = Router()
  router.use(requireLogin(db))
  const find = (id: number) => (db.prepare(`${SELECT} WHERE l.id = ?`).get(id) as { id: number; classId: number } | undefined) ?? fail(404, 'Stunde nicht gefunden.')

  /** GET /api/lessons?classId=&date= : Unterrichtsstunden (Stundenplan/Klassenbuch), beide Filter optional. Antwort 200; 401 ohne Login. */
  router.get('/', (req, res) => {
    const where: string[] = []
    const args: (string | number)[] = []
    const rawClassId = text(req.query.classId)
    if (rawClassId) {
      const cid = Number(rawClassId)
      if (!Number.isInteger(cid) || cid <= 0) return void res.json([])
      where.push('l.class_id = ?')
      args.push(cid)
    }
    if (text(req.query.date)) {
      where.push('l.date = ?')
      args.push(text(req.query.date))
    }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : ''
    res.json(db.prepare(`${SELECT}${clause} ORDER BY l.date, l.period, l.id`).all(...args))
  })

  /** GET /api/lessons/:id : Stunde inklusive Anwesenheit aller Schüler der Klasse (`status: null` = noch nicht erfasst). Antwort 200; 401 ohne Login, 404 bei unbekannter ID. */
  router.get('/:id', (req, res) => {
    const lesson = find(idParam(req.params.id))
    const attendance = db
      .prepare(
        `SELECT s.id AS studentId, s.name AS studentName, a.status, COALESCE(a.note, '') AS note
         FROM students s LEFT JOIN attendance a ON a.student_id = s.id AND a.lesson_id = ?
         WHERE s.class_id = ? ORDER BY s.name`,
      )
      .all(lesson.id, lesson.classId)
    res.json({ ...lesson, attendance })
  })

  /** POST /api/lessons : Klassenbuch-Eintrag (`classId`, `subject`, `date`, `topic`, `period?`, `homework?`). Antwort 201; 400 bei fehlenden Feldern oder unbekannter Klasse, 401 ohne Login. */
  router.post('/', (req, res) => {
    const l = lessonBody(req.body)
    const classId = Number(req.body?.classId)
    if (!Number.isInteger(classId) || classId <= 0 || !db.prepare('SELECT 1 FROM classes WHERE id = ?').get(classId)) {
      fail(400, 'Klasse existiert nicht.')
    }
    const { lastInsertRowid } = db
      .prepare('INSERT INTO lessons (class_id, teacher_id, subject, date, period, topic, homework) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(classId, req.user!.id, l.subject, l.date, l.period, l.topic, l.homework)
    res.status(201).json(find(Number(lastInsertRowid)))
  })

  /** PUT /api/lessons/:id : bearbeitet Fach, Datum, Stunde, Thema und Hausaufgabe. Antwort 200; 400 bei fehlenden Feldern, 401 ohne Login, 404 bei unbekannter ID. */
  router.put('/:id', (req, res) => {
    const lesson = find(idParam(req.params.id))
    const l = lessonBody(req.body)
    db.prepare('UPDATE lessons SET subject = ?, date = ?, period = ?, topic = ?, homework = ? WHERE id = ?').run(
      l.subject,
      l.date,
      l.period,
      l.topic,
      l.homework,
      lesson.id,
    )
    res.json(find(lesson.id))
  })

  /** DELETE /api/lessons/:id : löscht die Stunde samt Anwesenheit (CASCADE). Antwort 204; 401 ohne Login, 404 bei unbekannter ID. */
  router.delete('/:id', (req, res) => {
    db.prepare('DELETE FROM lessons WHERE id = ?').run(find(idParam(req.params.id)).id)
    res.status(204).end()
  })

  /**
   * PUT /api/lessons/:id/attendance : erfasst oder ändert die Anwesenheit eines Schülers (Upsert).
   * Body: `studentId`, `status` (anwesend/krank/entschuldigt/unentschuldigt), `note?`. Antwort 200; 400 bei ungültigem Status
   * oder Schüler aus einer anderen Klasse, 401 ohne Login, 404 bei unbekannter Stunde.
   */
  router.put('/:id/attendance', (req, res) => {
    const lesson = find(idParam(req.params.id))
    const studentId = Number(req.body?.studentId)
    const status = text(req.body?.status)
    const note = text(req.body?.note)
    if (!STATUSES.includes(status)) fail(400, `Status muss einer von ${STATUSES.join(', ')} sein.`)
    const student = db.prepare('SELECT name, class_id AS classId FROM students WHERE id = ?').get(studentId) as
      | { name: string; classId: number }
      | undefined
    if (student?.classId !== lesson.classId) fail(400, 'Der Schüler gehört nicht zur Klasse dieser Stunde.')
    db.prepare(
      `INSERT INTO attendance (lesson_id, student_id, status, note) VALUES (?, ?, ?, ?)
       ON CONFLICT(lesson_id, student_id) DO UPDATE SET status = excluded.status, note = excluded.note`,
    ).run(lesson.id, studentId, status, note)
    res.json({ lessonId: lesson.id, studentId, studentName: student.name, status, note })
  })

  return router
}
