import { ApiError, request, USE_MOCK } from './client'
import { authState, getToken } from '../stores/auth'
import { mockClassId, mockClassName } from './classes'
import { getMockAbsences } from './lessons'
import { listStudents } from './students'

/**
 * Kalender-API: `GET /calendar` sowie `POST/PUT/DELETE /appointments`.
 * Im Mock-Modus werden Fehltage aus den Mock-Stunden abgeleitet; Termine liegen im Speicher.
 */

/**
 * Mögliche Arten von Terminen.
 * @type {readonly string[]}
 */
export const APPOINTMENT_KINDS = ['Elternsprechtag', 'Klassentermin']

/** @typedef {{id: string, type: 'absence' | 'appointment', kind: string, date: string, startTime: string, endTime: string, title: string, note: string, className: string, studentId: number | null, studentName: string | null, status: string | null, appointmentId: number | null}} CalendarEvent */
/** @typedef {{classId: number, studentId?: number | null, kind: string, date: string, startTime?: string, endTime?: string, title: string, note?: string}} AppointmentInput */

const SEVERITY = { anwesend: 0, entschuldigt: 1, krank: 2, unentschuldigt: 3 }

/** @type {Array<{id: number, className: string, studentId: number | null, kind: string, date: string, startTime: string, endTime: string, title: string, note: string}>} */
let mockAppointments = [
  [
    '10a',
    2,
    'Elternsprechtag',
    '2027-01-14',
    '16:00',
    '16:20',
    'Elternsprechtag Emilia Richter',
    'Versetzung, Praktikum',
  ],
  [
    '10a',
    19,
    'Elternsprechtag',
    '2027-01-14',
    '16:20',
    '16:40',
    'Elternsprechtag Hans Meyer',
    'Fehlzeiten im Dezember',
  ],
  ['10a', 8, 'Elternsprechtag', '2027-01-14', '16:40', '17:00', 'Elternsprechtag Anna Müller', ''],
  [
    '10a',
    null,
    'Klassentermin',
    '2027-01-21',
    '08:00',
    '',
    'Klassenarbeit Mathematik',
    'Quadratische Funktionen',
  ],
  [
    '10a',
    null,
    'Klassentermin',
    '2026-12-22',
    '10:00',
    '11:30',
    'Weihnachtsfeier der Klasse',
    'Raum 204',
  ],
  [
    '7c',
    1,
    'Elternsprechtag',
    '2027-01-14',
    '17:00',
    '17:20',
    'Elternsprechtag Lukas Bergmann',
    '',
  ],
  ['7c', null, 'Klassentermin', '2027-01-28', '', '', 'Wandertag', 'Treffpunkt Schulhof'],
].map(([className, studentId, kind, date, startTime, endTime, title, note], index) => ({
  id: index + 1,
  className,
  studentId,
  kind,
  date,
  startTime,
  endTime,
  title,
  note,
}))

/**
 * Prüft einen Termin und liefert die bereinigten Felder (nur Mock-Modus, spiegelt die Server-Validierung).
 * @param {AppointmentInput} data Eingabe
 * @returns {Required<Omit<AppointmentInput, 'classId'>> & {studentId: number | null}} Bereinigte Daten
 * @throws {ApiError} 400 bei ungültigen Feldern
 */
function cleanMockAppointment(data) {
  const clean = {
    kind: data.kind,
    studentId: data.studentId ? Number(data.studentId) : null,
    date: (data.date ?? '').trim(),
    startTime: (data.startTime ?? '').trim(),
    endTime: (data.endTime ?? '').trim(),
    title: (data.title ?? '').trim(),
    note: (data.note ?? '').trim(),
  }
  const timeOk = (t) => !t || /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
  const fail = (message) => {
    throw new ApiError(400, message, 'VALIDATION_ERROR', [message])
  }
  if (!APPOINTMENT_KINDS.includes(clean.kind))
    fail(`Art muss einer von ${APPOINTMENT_KINDS.join(', ')} sein.`)
  if (clean.kind === 'Elternsprechtag' && !clean.studentId)
    fail('Ein Elternsprechtag braucht einen Schüler (studentId).')
  if (clean.kind === 'Klassentermin' && clean.studentId)
    fail('Ein Klassentermin gilt für die ganze Klasse und darf keinen Schüler enthalten.')
  if (clean.title.length < 2) fail('Titel muss mindestens 2 Zeichen lang sein.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean.date)) fail('Datum muss im Format YYYY-MM-DD vorliegen.')
  if (!timeOk(clean.startTime) || !timeOk(clean.endTime))
    fail('Uhrzeiten müssen im Format HH:MM vorliegen.')
  if (clean.endTime && !clean.startTime) fail('Ein Ende braucht auch einen Beginn.')
  if (clean.endTime && clean.endTime < clean.startTime)
    fail('Das Ende darf nicht vor dem Beginn liegen.')
  return clean
}

/**
 * Wandelt einen Mock-Termin in das API-Format um.
 * @param {typeof mockAppointments[number]} a Mock-Termin
 * @param {Map<number, string>} names Schülernamen nach ID
 * @returns {Object} Termin im Format der API (`GET /appointments/...`-Antwort)
 */
function toAppointment(a, names) {
  return {
    id: a.id,
    classId: mockClassId(a.className),
    className: a.className,
    studentId: a.studentId,
    studentName: a.studentId ? (names.get(a.studentId) ?? null) : null,
    teacher: 'Max Mustermann',
    kind: a.kind,
    date: a.date,
    startTime: a.startTime,
    endTime: a.endTime,
    title: a.title,
    note: a.note,
  }
}

/**
 * Mock-Implementierung von `GET /calendar`.
 * @param {{classId?: number | string, studentId?: number | string, from?: string, to?: string}} filter Filter
 * @returns {Promise<{from: string | null, to: string | null, events: CalendarEvent[]}>}
 */
async function mockCalendar({ classId, studentId, from, to }) {
  const { items } = await listStudents({ page: 1, limit: 10000 })
  const byId = new Map(items.map((s) => [s.id, s]))
  const names = new Map(items.map((s) => [s.id, s.name]))
  let wantedClass = classId ? mockClassName(classId) : undefined
  let wantedStudent = studentId ? Number(studentId) : undefined

  if (authState.user?.role === 'Schueler') {
    const own = items.find((s) => s.email === authState.user.email)
    if (!own) return { from: from ?? null, to: to ?? null, events: [] }
    wantedStudent = own.id
    wantedClass = own.class
  } else if (wantedStudent && !wantedClass) {
    wantedClass = byId.get(wantedStudent)?.class
    if (!wantedClass) return { from: from ?? null, to: to ?? null, events: [] }
  }
  const inRange = (date) => (!from || date >= from) && (!to || date <= to)

  // Fehlzeiten pro Schüler und Tag zusammenfassen
  const days = new Map()
  for (const absence of getMockAbsences()) {
    const student = byId.get(absence.studentId)
    if (!student || !inRange(absence.date)) continue
    if (wantedClass && student.class !== wantedClass) continue
    if (wantedStudent && student.id !== wantedStudent) continue
    const key = `${student.id}|${absence.date}`
    days.set(key, [...(days.get(key) ?? []), { ...absence, student }])
  }
  /** @type {CalendarEvent[]} */
  const events = []
  for (const [key, group] of days) {
    const worst = group.reduce((a, b) => (SEVERITY[b.status] > SEVERITY[a.status] ? b : a))
    const periods = group.map((g) => g.period).sort((a, b) => a - b)
    events.push({
      id: `absence-${key}`,
      type: 'absence',
      kind: 'Fehlzeit',
      date: worst.date,
      startTime: '',
      endTime: '',
      title: `${worst.student.name}: ${worst.status} (Std. ${periods.join(', ')})`,
      note: group.map((g) => g.note).find(Boolean) ?? '',
      className: worst.student.class,
      studentId: worst.student.id,
      studentName: worst.student.name,
      status: worst.status,
      appointmentId: null,
    })
  }
  for (const a of mockAppointments) {
    if (!inRange(a.date)) continue
    if (wantedClass && a.className !== wantedClass) continue
    if (wantedStudent && a.studentId !== null && a.studentId !== wantedStudent) continue
    events.push({
      id: `appointment-${a.id}`,
      type: 'appointment',
      kind: a.kind,
      date: a.date,
      startTime: a.startTime,
      endTime: a.endTime,
      title: a.title,
      note: a.note,
      className: a.className,
      studentId: a.studentId,
      studentName: a.studentId ? (names.get(a.studentId) ?? null) : null,
      status: null,
      appointmentId: a.id,
    })
  }
  events.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.startTime.localeCompare(b.startTime) ||
      a.id.localeCompare(b.id),
  )
  return { from: from ?? null, to: to ?? null, events }
}

/**
 * Fehltage und Termine abrufen (GET /calendar). Lehrkräfte sehen alle Klassen (filterbar),
 * Schüler nur ihre eigenen Daten und die Klassentermine ihrer Klasse.
 * @param {{classId?: number | string, studentId?: number | string, from?: string, to?: string}} [filter] Alle Filter optional
 * @returns {Promise<{from: string | null, to: string | null, events: CalendarEvent[]}>}
 * @throws {ApiError} 401 ohne Anmeldung, 400 bei ungültigen Parametern
 */
export async function getCalendar(filter = {}) {
  if (!USE_MOCK) {
    const query = new URLSearchParams(
      Object.entries(filter).filter(([, v]) => v !== '' && v != null),
    )
    return request(`/calendar?${query}`, { token: getToken() ?? undefined })
  }
  if (!getToken()) throw new ApiError(401, 'Nicht angemeldet.', 'UNAUTHORIZED')
  return mockCalendar(filter)
}

/**
 * Termin anlegen (POST /appointments): Elternsprechtag (mit Schüler) oder Klassentermin.
 * @param {AppointmentInput} data Termindaten
 * @returns {Promise<Object>} Angelegter Termin
 * @throws {ApiError} 400 bei ungültigen Daten, 401/403 ohne Lehrer-Berechtigung
 */
export async function createAppointment(data) {
  if (!USE_MOCK) {
    return request('/appointments', { method: 'POST', body: data, token: getToken() ?? undefined })
  }
  const className = mockClassName(data.classId)
  if (!className) throw new ApiError(400, `Klasse mit ID ${data.classId} existiert nicht.`)
  const clean = cleanMockAppointment(data)
  const created = { id: Math.max(0, ...mockAppointments.map((a) => a.id)) + 1, className, ...clean }
  mockAppointments.push(created)
  const { items } = await listStudents({ page: 1, limit: 10000 })
  return toAppointment(created, new Map(items.map((s) => [s.id, s.name])))
}

/**
 * Termin ändern (PUT /appointments/:id). Die Klasse eines Termins bleibt unverändert.
 * @param {number | string} id Termin-ID
 * @param {AppointmentInput} data Neue Werte
 * @returns {Promise<Object>} Geänderter Termin
 * @throws {ApiError} 400 bei ungültigen Daten, 404 bei unbekanntem Termin
 */
export async function updateAppointment(id, data) {
  if (!USE_MOCK) {
    return request(`/appointments/${encodeURIComponent(String(id))}`, {
      method: 'PUT',
      body: data,
      token: getToken() ?? undefined,
    })
  }
  const found = mockAppointments.find((a) => a.id === Number(id))
  if (!found) throw new ApiError(404, 'Termin nicht gefunden', 'NOT_FOUND')
  Object.assign(found, cleanMockAppointment(data))
  const { items } = await listStudents({ page: 1, limit: 10000 })
  return toAppointment(found, new Map(items.map((s) => [s.id, s.name])))
}

/**
 * Termin löschen (DELETE /appointments/:id).
 * @param {number | string} id Termin-ID
 * @returns {Promise<null>}
 * @throws {ApiError} 404 bei unbekanntem Termin
 */
export async function deleteAppointment(id) {
  if (!USE_MOCK) {
    return request(`/appointments/${encodeURIComponent(String(id))}`, {
      method: 'DELETE',
      token: getToken() ?? undefined,
    })
  }
  const numericId = Number(id)
  if (!mockAppointments.some((a) => a.id === numericId)) {
    throw new ApiError(404, 'Termin nicht gefunden', 'NOT_FOUND')
  }
  mockAppointments = mockAppointments.filter((a) => a.id !== numericId)
  return null
}
