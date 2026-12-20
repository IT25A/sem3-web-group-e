import { Router } from 'express'
import { requireAuth } from '../auth.ts'
import { notFound, parseId, validationError } from '../errors.ts'
import type { Appointment, AppointmentInput, Db } from '../types.ts'
import { parseAppointment } from '../validation.ts'

const APPOINTMENT_SELECT = `
  SELECT a.id, a.class_id AS classId, c.name AS className, a.student_id AS studentId,
         s.name AS studentName, u.name AS teacher, a.kind, a.date,
         a.start_time AS startTime, a.end_time AS endTime, a.title, a.note
  FROM appointments a
  JOIN classes c ON c.id = a.class_id
  LEFT JOIN students s ON s.id = a.student_id
  LEFT JOIN users u ON u.id = a.teacher_id`

/**
 * Router für Termine (`/api/appointments`): Elternsprechtage (pro Schüler) und Klassentermine.
 * Lesen läuft über `GET /api/calendar`; Schreiben dürfen nur Lehrkräfte.
 * @param db Datenbank
 * @returns Konfigurierter Router
 */
export function appointmentsRouter(db: Db): Router {
  const router = Router()
  const teacherOnly = requireAuth(db, ['Lehrer'])
  const findAppointment = db.prepare(`${APPOINTMENT_SELECT} WHERE a.id = ?`)

  const requireAppointment = (id: number): Appointment => {
    const found = findAppointment.get(id) as Appointment | undefined
    if (!found) throw notFound('Termin nicht gefunden')
    return found
  }

  /** Prüft, dass der Schüler (falls angegeben) zur Klasse des Termins gehört. */
  const assertStudentInClass = (data: AppointmentInput, classId: number): void => {
    if (data.studentId === null) return
    const student = db.prepare('SELECT class_id AS classId FROM students WHERE id = ?').get(data.studentId) as
      | { classId: number }
      | undefined
    if (!student || student.classId !== classId) {
      throw validationError(['Der Schüler gehört nicht zur Klasse dieses Termins.'])
    }
  }

  // POST /api/appointments – neuer Termin, z. B. { classId, studentId, kind: "Elternsprechtag", date, startTime, title }.
  router.post('/', teacherOnly, (req, res) => {
    const data = parseAppointment(req.body)
    if (data.classId === null) throw validationError(['classId ist erforderlich.'])
    if (!db.prepare('SELECT 1 FROM classes WHERE id = ?').get(data.classId)) {
      throw validationError([`Klasse mit ID ${data.classId} existiert nicht.`])
    }
    assertStudentInClass(data, data.classId)
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO appointments (class_id, student_id, teacher_id, kind, date, start_time, end_time, title, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(data.classId, data.studentId, req.user!.id, data.kind, data.date, data.startTime, data.endTime, data.title, data.note)
    res
      .status(201)
      .location(`/api/appointments/${lastInsertRowid}`)
      .json(requireAppointment(Number(lastInsertRowid)))
  })

  // PUT /api/appointments/:id – Termin ändern; die Klasse eines Termins ist unveränderlich.
  router.put('/:id', teacherOnly, (req, res) => {
    const current = requireAppointment(parseId(req.params.id))
    const data = parseAppointment(req.body)
    if (data.classId !== null && data.classId !== current.classId) {
      throw validationError(['Die Klasse eines Termins kann nicht geändert werden.'])
    }
    assertStudentInClass(data, current.classId)
    db.prepare(
      `UPDATE appointments SET student_id = ?, kind = ?, date = ?, start_time = ?, end_time = ?, title = ?, note = ?
       WHERE id = ?`,
    ).run(data.studentId, data.kind, data.date, data.startTime, data.endTime, data.title, data.note, current.id)
    res.json(requireAppointment(current.id))
  })

  // DELETE /api/appointments/:id
  router.delete('/:id', teacherOnly, (req, res) => {
    db.prepare('DELETE FROM appointments WHERE id = ?').run(requireAppointment(parseId(req.params.id)).id)
    res.status(204).end()
  })

  return router
}
