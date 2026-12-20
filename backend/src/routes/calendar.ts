import { Router } from 'express'
import { fail, idParam, isValidIsoDate, isValidTime, requireLogin, text } from '../util.ts'
import type { Db } from '../util.ts'

// Bei mehreren Fehlzeiten am selben Tag zählt die gravierendste (Index = Schweregrad).
const SEVERITY = ['', 'entschuldigt', 'krank', 'unentschuldigt']

/** Baut `AND …`-Bedingungen samt Werten für eine SQL-Abfrage. */
function conditions(parts: [string, string | number | undefined][]) {
  const used = parts.filter(([, value]) => value !== undefined && value !== '') as [string, string | number][]
  return { sql: used.map(([sql]) => ` AND ${sql}`).join(''), args: used.map(([, value]) => value) }
}

/**
 * Kalender (`GET /api/calendar`) und Termine (`POST/DELETE /api/appointments`).
 * Der Kalender zeigt Fehltage (aus der Anwesenheit) und Termine aller Klassen, filterbar nach Klasse und Schüler.
 */
export function calendarRouter(db: Db): Router {
  const router = Router()
  const login = requireLogin(db)
  const classOf = db.prepare('SELECT class_id AS classId FROM students WHERE id = ?')

  /**
   * GET /api/calendar – Fehltage (aus der Anwesenheit, pro Schüler und Tag verdichtet) und Termine.
   * Query: `classId`, `studentId`, `from`, `to` (alle optional). Mit `studentId` erscheinen dessen Fehltage und Elternsprechtage
   * sowie die Klassentermine seiner Klasse. Antwort 200 `{events}`; 401 ohne Login.
   */
  router.get('/calendar', login, (req, res) => {
    const from = text(req.query.from)
    const to = text(req.query.to)
    const rawClassId = text(req.query.classId)
    const rawStudentId = text(req.query.studentId)
    let classId: number | undefined
    if (rawClassId) {
      const parsed = Number(rawClassId)
      if (!Number.isInteger(parsed) || parsed <= 0) return void res.json({ events: [] })
      classId = parsed
    }
    let studentId: number | undefined
    if (rawStudentId) {
      const parsed = Number(rawStudentId)
      if (!Number.isInteger(parsed) || parsed <= 0) return void res.json({ events: [] })
      studentId = parsed
    }
    if (studentId) {
      const own = classOf.get(studentId) as { classId: number } | undefined
      if (!own || (classId !== undefined && own.classId !== classId)) return void res.json({ events: [] })
      classId = own.classId
    }

    const absenceFilter = conditions([
      ['s.class_id = ?', classId],
      ['s.id = ?', studentId],
      ['l.date >= ?', from],
      ['l.date <= ?', to],
    ])
    const absences = db
      .prepare(
        `SELECT s.id AS studentId, s.name AS studentName, c.name AS className, l.date,
                GROUP_CONCAT(l.period) AS periods, MAX(a.note) AS note,
                MAX(CASE a.status WHEN 'unentschuldigt' THEN 3 WHEN 'krank' THEN 2 ELSE 1 END) AS severity
         FROM attendance a JOIN lessons l ON l.id = a.lesson_id
         JOIN students s ON s.id = a.student_id JOIN classes c ON c.id = s.class_id
         WHERE a.status != 'anwesend'${absenceFilter.sql} GROUP BY s.id, l.date`,
      )
      .all(...absenceFilter.args) as {
      studentId: number
      studentName: string
      className: string
      date: string
      periods: string
      note: string
      severity: number
    }[]

    // Termine der Klasse; bei einem Schüler-Filter nur Klassentermine und seine eigenen Elternsprechtage.
    const appointmentFilter = conditions([
      ['a.class_id = ?', classId],
      ['a.date >= ?', from],
      ['a.date <= ?', to],
    ])
    const ownOnly = studentId ? ' AND (a.student_id IS NULL OR a.student_id = ?)' : ''
    const appointments = db
      .prepare(
        `SELECT a.id, a.date, a.start_time AS startTime, a.end_time AS endTime, a.title, a.note,
                c.name AS className, a.student_id AS studentId, s.name AS studentName
         FROM appointments a JOIN classes c ON c.id = a.class_id LEFT JOIN students s ON s.id = a.student_id
         WHERE 1 = 1${appointmentFilter.sql}${ownOnly}`,
      )
      .all(...appointmentFilter.args, ...(studentId ? [studentId] : [])) as {
      id: number
      date: string
      startTime: string
      endTime: string
      title: string
      note: string
      className: string
      studentId: number | null
      studentName: string | null
    }[]

    const events = [
      ...absences.map((a) => {
        const periods = [...new Set(a.periods.split(',').map(Number))].sort((x, y) => x - y)
        const status = SEVERITY[a.severity]
        return {
          id: `absence-${a.studentId}-${a.date}`,
          type: 'absence',
          kind: 'Fehlzeit',
          date: a.date,
          startTime: '',
          endTime: '',
          title: `${a.studentName}: ${status} (Std. ${periods.join(', ')})`,
          note: a.note,
          className: a.className,
          studentId: a.studentId,
          studentName: a.studentName,
          status,
          appointmentId: null,
        }
      }),
      ...appointments.map((a) => ({
        ...a,
        id: `appointment-${a.id}`,
        type: 'appointment',
        kind: a.studentId ? 'Elternsprechtag' : 'Klassentermin',
        status: null,
        appointmentId: a.id,
      })),
    ].sort((x, y) => x.date.localeCompare(y.date) || x.startTime.localeCompare(y.startTime))
    res.json({ events })
  })

  /**
   * POST /api/appointments – legt einen Termin an: mit `studentId` ein Elternsprechtag, ohne ein Klassentermin.
   * Body: `classId`, `date`, `title`, `studentId?`, `startTime?`, `endTime?`, `note?`. Antwort 201; 400 bei ungültigen Daten, 401 ohne Login.
   */
  router.post('/appointments', login, (req, res) => {
    const classId = Number(req.body?.classId)
    const studentId = Number(req.body?.studentId) || null
    const title = text(req.body?.title)
    const date = text(req.body?.date)
    const startTime = text(req.body?.startTime)
    const endTime = text(req.body?.endTime)
    const note = text(req.body?.note)
    if (!title || !date) fail(400, 'Titel und Datum sind erforderlich.')
    if (!isValidIsoDate(date)) fail(400, 'Datum muss ein gültiges Datum im Format YYYY-MM-DD sein.')
    if (startTime && !isValidTime(startTime)) fail(400, 'Startzeit muss im Format HH:MM angegeben werden.')
    if (endTime && !isValidTime(endTime)) fail(400, 'Endzeit muss im Format HH:MM angegeben werden.')
    if (endTime && !startTime) fail(400, 'Bei angegebenem Ende muss auch ein Beginn angegeben werden.')
    if (startTime && endTime && endTime < startTime) fail(400, 'Endzeit darf nicht vor der Startzeit liegen.')
    if (!Number.isInteger(classId) || classId <= 0 || !db.prepare('SELECT 1 FROM classes WHERE id = ?').get(classId)) {
      fail(400, 'Klasse existiert nicht.')
    }
    if (studentId && (classOf.get(studentId) as { classId: number } | undefined)?.classId !== classId) {
      fail(400, 'Der Schüler gehört nicht zu dieser Klasse.')
    }
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO appointments (class_id, student_id, teacher_id, date, start_time, end_time, title, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(classId, studentId, req.user!.id, date, startTime, endTime, title, note)
    res.status(201).json({ id: Number(lastInsertRowid), classId, studentId, date, startTime, endTime, title, note })
  })

  /** DELETE /api/appointments/:id – löscht einen Termin. Antwort 204; 401 ohne Login, 404 bei unbekannter ID. */
  router.delete('/appointments/:id', login, (req, res) => {
    if (!db.prepare('DELETE FROM appointments WHERE id = ?').run(idParam(req.params.id)).changes) {
      fail(404, 'Termin nicht gefunden.')
    }
    res.status(204).end()
  })

  return router
}
