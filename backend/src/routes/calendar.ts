import { Router } from 'express'
import { requireAuth } from '../auth.ts'
import { validationError } from '../errors.ts'
import type { CalendarEvent, Db, StudentStatus } from '../types.ts'
import { parseRange, queryString } from '../validation.ts'

// Bei mehreren Fehlzeiten am selben Tag zählt die gravierendste.
const SEVERITY: Record<StudentStatus, number> = {
  anwesend: 0,
  entschuldigt: 1,
  krank: 2,
  unentschuldigt: 3,
}

interface AbsenceRow {
  studentId: number
  studentName: string
  className: string
  date: string
  period: number
  subject: string
  status: StudentStatus
  note: string
}

/**
 * Router für den Kalender (`/api/calendar`): Fehltage und Termine, zugeschnitten auf die Rolle.
 * Lehrkräfte/Sekretariat sehen alle Klassen (filterbar), Schüler nur ihre eigenen Daten
 * sowie die Klassentermine ihrer Klasse.
 * @param db Datenbank
 * @returns Konfigurierter Router
 */
export function calendarRouter(db: Db): Router {
  const router = Router()

  // GET /api/calendar?classId=&studentId=&from=&to= – alle Filter optional, Anmeldung erforderlich.
  router.get('/', requireAuth(db), (req, res) => {
    const user = req.user!
    const { from, to } = parseRange(req.query)
    let classId: number | undefined
    let studentId: number | undefined

    if (user.role === 'Schueler') {
      const own = user.studentId
        ? (db.prepare('SELECT class_id AS classId FROM students WHERE id = ?').get(user.studentId) as
            | { classId: number }
            | undefined)
        : undefined
      if (!own) {
        res.json({ from: from ?? null, to: to ?? null, events: [] })
        return
      }
      studentId = user.studentId!
      classId = own.classId
    } else {
      for (const [name, raw] of [['classId', req.query.classId], ['studentId', req.query.studentId]] as const) {
        const value = queryString(raw)
        if (value !== undefined && !/^\d+$/.test(value)) {
          throw validationError([`${name} muss eine positive Ganzzahl sein.`])
        }
      }
      const rawClass = queryString(req.query.classId)
      const rawStudent = queryString(req.query.studentId)
      classId = rawClass ? Number(rawClass) : undefined
      studentId = rawStudent ? Number(rawStudent) : undefined
      if (studentId !== undefined && classId === undefined) {
        // Klassentermine gehören zur Klasse des gewählten Schülers, nicht zu allen Klassen.
        const owner = db.prepare('SELECT class_id AS classId FROM students WHERE id = ?').get(studentId) as
          | { classId: number }
          | undefined
        if (!owner) {
          res.json({ from: from ?? null, to: to ?? null, events: [] })
          return
        }
        classId = owner.classId
      }
    }

    const where: string[] = []
    const params: (string | number)[] = []
    if (classId !== undefined) {
      where.push('s.class_id = ?')
      params.push(classId)
    }
    if (studentId !== undefined) {
      where.push('s.id = ?')
      params.push(studentId)
    }
    const rangeSql = (column: string): { sql: string; values: string[] } => {
      const parts: string[] = []
      const values: string[] = []
      if (from) {
        parts.push(`${column} >= ?`)
        values.push(from)
      }
      if (to) {
        parts.push(`${column} <= ?`)
        values.push(to)
      }
      return { sql: parts.map((part) => ` AND ${part}`).join(''), values }
    }
    const studentFilter = where.map((part) => ` AND ${part}`).join('')

    // 1) Fehlzeiten aus dem Klassenbuch (pro Stunde), danach pro Schüler und Tag zusammengefasst.
    const lessonRange = rangeSql('l.date')
    const rows = db
      .prepare(
        `SELECT s.id AS studentId, s.name AS studentName, c.name AS className, l.date, l.period,
                l.subject, a.status, a.note
         FROM attendance a
         JOIN lessons l ON l.id = a.lesson_id
         JOIN students s ON s.id = a.student_id
         JOIN classes c ON c.id = s.class_id
         WHERE a.status != 'anwesend'${studentFilter}${lessonRange.sql}
         ORDER BY l.date, l.period`,
      )
      .all(...params, ...lessonRange.values) as AbsenceRow[]

    const events: CalendarEvent[] = []
    const byDay = new Map<string, AbsenceRow[]>()
    for (const row of rows) {
      const key = `${row.studentId}|${row.date}`
      byDay.set(key, [...(byDay.get(key) ?? []), row])
    }
    for (const [key, group] of byDay) {
      const worst = group.reduce((a, b) => (SEVERITY[b.status] > SEVERITY[a.status] ? b : a))
      const periods = group.map((row) => row.period)
      const note = group.map((row) => row.note).find(Boolean) ?? ''
      events.push({
        id: `absence-${key}`,
        type: 'absence',
        kind: 'Fehlzeit',
        date: worst.date,
        startTime: '',
        endTime: '',
        title: `${worst.studentName}: ${worst.status} (Std. ${periods.join(', ')})`,
        note,
        className: worst.className,
        studentId: worst.studentId,
        studentName: worst.studentName,
        status: worst.status,
        appointmentId: null,
      })
    }

    // 2) Manuelle Fehlzeit-Einträge, sofern für den Tag keine Klassenbuch-Fehlzeit existiert.
    const entryRange = rangeSql('e.date')
    const entryRows = db
      .prepare(
        `SELECT e.id, e.date, e.note, s.id AS studentId, s.name AS studentName, c.name AS className
         FROM entries e JOIN students s ON s.id = e.student_id JOIN classes c ON c.id = s.class_id
         WHERE e.type = 'Fehlzeit'${studentFilter}${entryRange.sql}
         ORDER BY e.date, e.id`,
      )
      .all(...params, ...entryRange.values) as {
      id: number
      date: string
      note: string
      studentId: number
      studentName: string
      className: string
    }[]
    for (const row of entryRows) {
      if (byDay.has(`${row.studentId}|${row.date}`)) continue
      events.push({
        id: `entry-${row.id}`,
        type: 'absence',
        kind: 'Fehlzeit',
        date: row.date,
        startTime: '',
        endTime: '',
        title: `${row.studentName}: Fehlzeit`,
        note: row.note,
        className: row.className,
        studentId: row.studentId,
        studentName: row.studentName,
        status: null,
        appointmentId: null,
      })
    }

    // 3) Termine: Klassentermine (ohne Schüler) und Elternsprechtage. Schüler sehen nur ihre eigenen.
    const appointmentWhere: string[] = []
    const appointmentParams: (string | number)[] = []
    if (classId !== undefined) {
      appointmentWhere.push('a.class_id = ?')
      appointmentParams.push(classId)
    }
    if (user.role === 'Schueler') {
      appointmentWhere.push('(a.student_id IS NULL OR a.student_id = ?)')
      appointmentParams.push(studentId!)
    } else if (studentId !== undefined) {
      appointmentWhere.push('(a.student_id IS NULL OR a.student_id = ?)')
      appointmentParams.push(studentId)
    }
    const appointmentRange = rangeSql('a.date')
    const appointmentRows = db
      .prepare(
        `SELECT a.id, a.kind, a.date, a.start_time AS startTime, a.end_time AS endTime, a.title, a.note,
                c.name AS className, a.student_id AS studentId, s.name AS studentName
         FROM appointments a
         JOIN classes c ON c.id = a.class_id
         LEFT JOIN students s ON s.id = a.student_id
         WHERE 1 = 1${appointmentWhere.map((part) => ` AND ${part}`).join('')}${appointmentRange.sql}
         ORDER BY a.date, a.start_time, a.id`,
      )
      .all(...appointmentParams, ...appointmentRange.values) as {
      id: number
      kind: CalendarEvent['kind']
      date: string
      startTime: string
      endTime: string
      title: string
      note: string
      className: string
      studentId: number | null
      studentName: string | null
    }[]
    for (const row of appointmentRows) {
      events.push({
        id: `appointment-${row.id}`,
        type: 'appointment',
        kind: row.kind,
        date: row.date,
        startTime: row.startTime,
        endTime: row.endTime,
        title: row.title,
        note: row.note,
        className: row.className,
        studentId: row.studentId,
        studentName: row.studentName,
        status: null,
        appointmentId: row.id,
      })
    }

    events.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id))
    res.json({ from: from ?? null, to: to ?? null, events })
  })

  return router
}
