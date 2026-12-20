import { Router } from 'express'
import { fail, idParam, requireLogin, text } from '../util.ts'
import type { Db } from '../util.ts'
import { STATUSES } from './students.ts'

const SELECT = `SELECT l.id, l.class_id AS classId, c.name AS className, u.name AS teacher,
                       l.subject, l.date, l.period, l.topic, l.homework
                FROM lessons l JOIN classes c ON c.id = l.class_id LEFT JOIN users u ON u.id = l.teacher_id`

/** Prüft den Body einer Stunde (Fach, Datum, Thema Pflicht) und gibt die bereinigten Felder zurück. */
function lessonBody(body: Record<string, unknown> | undefined) {
  const lesson = {
    subject: text(body?.subject),
    date: text(body?.date),
    period: Number(body?.period) || 1,
    topic: text(body?.topic),
    homework: text(body?.homework),
  }
  if (!lesson.subject || !lesson.date || !lesson.topic) fail(400, 'Fach, Datum und Thema sind erforderlich.')
  return lesson
}

/** Klassenbuch (`/api/lessons`) mit Anwesenheit pro Stunde. Schreiben nur mit Login. */
export function lessonsRouter(db: Db): Router {
  const router = Router()
  const login = requireLogin(db)
  const find = (id: number) => (db.prepare(`${SELECT} WHERE l.id = ?`).get(id) as { id: number; classId: number } | undefined) ?? fail(404, 'Stunde nicht gefunden.')

  // GET /api/lessons?classId=&date= (beide Filter optional)
  router.get('/', (req, res) => {
    const where: string[] = []
    const args: (string | number)[] = []
    if (text(req.query.classId)) {
      where.push('l.class_id = ?')
      args.push(Number(req.query.classId))
    }
    if (text(req.query.date)) {
      where.push('l.date = ?')
      args.push(text(req.query.date))
    }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : ''
    res.json(db.prepare(`${SELECT}${clause} ORDER BY l.date, l.period, l.id`).all(...args))
  })

  // Stunde inklusive Anwesenheit aller Schüler der Klasse (status null = noch nicht erfasst).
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

  router.post('/', login, (req, res) => {
    const l = lessonBody(req.body)
    const classId = Number(req.body?.classId)
    if (!db.prepare('SELECT 1 FROM classes WHERE id = ?').get(classId)) fail(400, 'Klasse existiert nicht.')
    const { lastInsertRowid } = db
      .prepare('INSERT INTO lessons (class_id, teacher_id, subject, date, period, topic, homework) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(classId, req.user!.id, l.subject, l.date, l.period, l.topic, l.homework)
    res.status(201).json(find(Number(lastInsertRowid)))
  })

  router.put('/:id', login, (req, res) => {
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

  // Anwesenheit eines Schülers erfassen (Upsert).
  router.put('/:id/attendance', login, (req, res) => {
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
