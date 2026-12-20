import { Router } from 'express'
import { requireAuth } from '../auth.ts'
import { notFound, parseId, validationError } from '../errors.ts'
import type { Db, Lesson } from '../types.ts'
import {
  isIsoDate,
  parseAttendance,
  parseLesson,
  queryString,
  todayIso,
} from '../validation.ts'

const LESSON_SELECT = `
  SELECT l.id, l.class_id AS classId, c.name AS className, u.name AS teacher,
         l.subject, l.date, l.period, l.topic, l.homework
  FROM lessons l
  JOIN classes c ON c.id = l.class_id
  LEFT JOIN users u ON u.id = l.teacher_id`

/**
 * Router für Unterrichtsstunden/Klassenbuch (`/api/lessons`) inklusive Anwesenheitserfassung.
 * @param db Datenbank
 * @returns Konfigurierter Router
 */
export function lessonsRouter(db: Db): Router {
  const router = Router()
  const teacherOnly = requireAuth(db, ['Lehrer'])
  const findLesson = db.prepare(`${LESSON_SELECT} WHERE l.id = ?`)

  const requireLesson = (id: number): Lesson => {
    const lesson = findLesson.get(id) as Lesson | undefined
    if (!lesson) throw notFound('Unterrichtsstunde nicht gefunden')
    return lesson
  }

  // GET /api/lessons?classId=&date=&subject= – Stundenplan, alle Filter optional und kombinierbar.
  router.get('/', (req, res) => {
    const where: string[] = []
    const params: (string | number)[] = []
    const classId = queryString(req.query.classId)
    if (classId !== undefined) {
      if (!/^\d+$/.test(classId)) throw validationError(['classId muss eine positive Ganzzahl sein.'])
      where.push('l.class_id = ?')
      params.push(Number(classId))
    }
    const date = queryString(req.query.date)
    if (date !== undefined) {
      if (!isIsoDate(date)) throw validationError(['date muss im Format YYYY-MM-DD vorliegen.'])
      where.push('l.date = ?')
      params.push(date)
    }
    const subject = queryString(req.query.subject)
    if (subject) {
      where.push('instr(fold(l.subject), ?) > 0')
      params.push(subject.toLowerCase())
    }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : ''
    res.json(
      db.prepare(`${LESSON_SELECT}${clause} ORDER BY l.date, l.period, l.id`).all(...params),
    )
  })

  // GET /api/lessons/:id – Stunde inkl. Anwesenheit aller Schüler der Klasse (`status: null` = noch nicht erfasst).
  router.get('/:id', (req, res) => {
    const lesson = requireLesson(parseId(req.params.id))
    const attendance = db
      .prepare(
        `SELECT s.id AS studentId, s.name AS studentName, a.status, COALESCE(a.note, '') AS note
         FROM students s
         LEFT JOIN attendance a ON a.student_id = s.id AND a.lesson_id = ?
         WHERE s.class_id = ? ORDER BY s.name`,
      )
      .all(lesson.id, lesson.classId)
    res.json({ ...lesson, attendance })
  })

  // POST /api/lessons – Klassenbuch-Eintrag (Fach, Datum, Thema, Hausaufgabe) für eine Klasse.
  router.post('/', teacherOnly, (req, res) => {
    const data = parseLesson(req.body)
    if (data.classId === null) throw validationError(['classId ist erforderlich.'])
    if (!db.prepare('SELECT 1 FROM classes WHERE id = ?').get(data.classId)) {
      throw validationError([`Klasse mit ID ${data.classId} existiert nicht.`])
    }
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO lessons (class_id, teacher_id, subject, date, period, topic, homework)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(data.classId, req.user!.id, data.subject, data.date, data.period, data.topic, data.homework)
    res
      .status(201)
      .location(`/api/lessons/${lastInsertRowid}`)
      .json(requireLesson(Number(lastInsertRowid)))
  })

  // PUT /api/lessons/:id – Eintrag bearbeiten; die Klasse einer Stunde ist unveränderlich.
  router.put('/:id', teacherOnly, (req, res) => {
    const lesson = requireLesson(parseId(req.params.id))
    const data = parseLesson(req.body)
    if (data.classId !== null && data.classId !== lesson.classId) {
      throw validationError(['Die Klasse einer Unterrichtsstunde kann nicht geändert werden.'])
    }
    db.prepare(
      'UPDATE lessons SET subject = ?, date = ?, period = ?, topic = ?, homework = ? WHERE id = ?',
    ).run(data.subject, data.date, data.period, data.topic, data.homework, lesson.id)
    res.json(requireLesson(lesson.id))
  })

  // DELETE /api/lessons/:id – löscht die Stunde samt Anwesenheiten.
  router.delete('/:id', teacherOnly, (req, res) => {
    db.prepare('DELETE FROM lessons WHERE id = ?').run(requireLesson(parseId(req.params.id)).id)
    res.status(204).end()
  })

  // PUT /api/lessons/:id/attendance – Anwesenheit/Fehlzeit eines Schülers (idempotent, Upsert).
  // Liegt die Stunde am heutigen Tag, wird zusätzlich der Tagesstatus des Schülers aktualisiert.
  router.put('/:id/attendance', teacherOnly, (req, res) => {
    const lesson = requireLesson(parseId(req.params.id))
    const data = parseAttendance(req.body)
    const student = db
      .prepare('SELECT id, name, class_id AS classId FROM students WHERE id = ?')
      .get(data.studentId) as { id: number; name: string; classId: number } | undefined
    if (!student || student.classId !== lesson.classId) {
      throw validationError(['Der Schüler gehört nicht zur Klasse dieser Unterrichtsstunde.'])
    }
    db.transaction(() => {
      db.prepare(
        `INSERT INTO attendance (lesson_id, student_id, status, note) VALUES (?, ?, ?, ?)
         ON CONFLICT(lesson_id, student_id) DO UPDATE SET status = excluded.status, note = excluded.note`,
      ).run(lesson.id, student.id, data.status, data.note)
      if (lesson.date === todayIso()) {
        db.prepare('UPDATE students SET status = ? WHERE id = ?').run(data.status, student.id)
      }
    })()
    res.json({
      lessonId: lesson.id,
      studentId: student.id,
      studentName: student.name,
      status: data.status,
      note: data.note,
    })
  })

  return router
}
