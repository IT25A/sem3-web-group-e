import { ApiError, request, USE_MOCK } from './client'
import { authState, getToken } from '../stores/auth'
import { mockClassId, mockClassName } from './classes'
import { listStudents, STUDENT_STATUSES } from './students'

/**
 * Klassenbuch-API: `GET/POST /lessons`, `GET/PUT/DELETE /lessons/:id`, `PUT /lessons/:id/attendance`.
 * Im Mock-Modus liegen die Daten im Speicher (identisch zu den Seed-Daten des Backends).
 */

/** @typedef {{id: number, classId: number, className: string, teacher: string | null, subject: string, date: string, period: number, topic: string, homework: string}} Lesson */
/** @typedef {{studentId: number, studentName: string, status: string | null, note: string}} AttendanceRow */

/** @type {Lesson[]} */
let mockLessons = [
  ['10a', 'Mathematik', '2026-12-11', 1, 'Quadratische Funktionen', 'AB S. 45, Nr. 1–3'],
  ['10a', 'Deutsch', '2026-12-11', 2, 'Erörterung: Aufbau und Argumente', ''],
  ['7c', 'Mathematik', '2026-12-12', 1, 'Bruchrechnung: Addition', 'Übungsblatt 3'],
  ['10b', 'Englisch', '2026-12-12', 3, 'Present Perfect', 'Vokabeln Unit 5'],
  ['9a', 'Geschichte', '2026-12-14', 2, 'Industrialisierung', 'Text lesen, S. 112'],
].map(([className, subject, date, period, topic, homework], index) => ({
  id: index + 1,
  classId: mockClassId(className),
  className,
  teacher: 'Max Mustermann',
  subject,
  date,
  period,
  topic,
  homework,
}))

// Schlüssel `${lessonId}:${studentId}` -> {status, note}
const mockAttendance = new Map(
  [
    [1, 2, 'entschuldigt', '1. Stunde entschuldigt'],
    [1, 8, 'anwesend', ''],
    [1, 10, 'anwesend', ''],
    [1, 19, 'krank', 'Grippe'],
    [2, 2, 'anwesend', ''],
    [2, 8, 'anwesend', ''],
    [2, 10, 'anwesend', ''],
    [2, 19, 'krank', 'Grippe'],
    [3, 1, 'anwesend', ''],
    [3, 11, 'anwesend', ''],
    [4, 9, 'krank', 'Attest liegt vor'],
    [4, 17, 'entschuldigt', 'Arzttermin'],
    [5, 5, 'entschuldigt', ''],
    [5, 13, 'unentschuldigt', 'Keine Rückmeldung'],
  ].map(([lessonId, studentId, status, note]) => [`${lessonId}:${studentId}`, { status, note }]),
)

/**
 * Fehlzeiten aller Mock-Stunden (nur Mock-Modus; Datenbasis des Mock-Kalenders).
 * @returns {Array<{studentId: number, date: string, period: number, status: string, note: string}>}
 */
export function getMockAbsences() {
  const rows = []
  for (const [key, value] of mockAttendance) {
    if (value.status === 'anwesend') continue
    const [lessonId, studentId] = key.split(':').map(Number)
    const lesson = mockLessons.find((l) => l.id === lessonId)
    if (lesson) rows.push({ studentId, date: lesson.date, period: lesson.period, ...value })
  }
  return rows
}

/**
 * Prüft Pflichtfelder einer Unterrichtsstunde (nur Mock-Modus, spiegelt die Server-Validierung).
 * @param {Partial<Lesson>} data Eingabe
 * @throws {ApiError} 400 bei ungültigen Feldern
 */
function validateMockLesson(data) {
  const period = Number(data.period ?? 1)
  if ((data.subject ?? '').trim().length < 2)
    throw new ApiError(400, 'Fach muss mindestens 2 Zeichen lang sein.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date ?? ''))
    throw new ApiError(400, 'Datum muss im Format YYYY-MM-DD vorliegen.')
  if (!Number.isInteger(period) || period < 1 || period > 10) {
    throw new ApiError(400, 'Stunde (period) muss eine Zahl zwischen 1 und 10 sein.')
  }
  if (!(data.topic ?? '').trim()) throw new ApiError(400, 'Thema darf nicht leer sein.')
}

/**
 * Unterrichtsstunden/Klassenbuch einer Klasse abrufen (GET /lessons?classId=&date=&subject=).
 * @param {{classId?: number | string, date?: string, subject?: string}} [filter] Alle Filter optional
 * @returns {Promise<Lesson[]>}
 * @throws {ApiError} Bei Netzwerk- oder Serverfehlern
 */
export async function listLessons({ classId, date, subject } = {}) {
  if (!USE_MOCK) {
    const query = new URLSearchParams(
      Object.entries({ classId, date, subject }).filter(([, v]) => v !== '' && v != null),
    )
    return request(`/lessons?${query}`, { token: getToken() ?? undefined })
  }
  const needle = (subject ?? '').toLowerCase()
  return mockLessons
    .filter(
      (l) =>
        (!classId || l.classId === Number(classId)) &&
        (!date || l.date === date) &&
        (!needle || l.subject.toLowerCase().includes(needle)),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period)
    .map((l) => ({ ...l }))
}

/**
 * Eine Stunde inklusive Anwesenheit aller Schüler der Klasse laden (GET /lessons/:id).
 * @param {number | string} id Stunden-ID
 * @returns {Promise<Lesson & {attendance: AttendanceRow[]}>}
 * @throws {ApiError} 404, wenn die Stunde nicht existiert
 */
export async function getLesson(id) {
  if (!USE_MOCK) {
    return request(`/lessons/${encodeURIComponent(String(id))}`, { token: getToken() ?? undefined })
  }
  const lesson = mockLessons.find((l) => l.id === Number(id))
  if (!lesson) throw new ApiError(404, 'Unterrichtsstunde nicht gefunden', 'NOT_FOUND')
  const { items } = await listStudents({ page: 1, limit: 10000, class: lesson.className })
  const attendance = items
    .map((s) => ({
      studentId: s.id,
      studentName: s.name,
      status: mockAttendance.get(`${lesson.id}:${s.id}`)?.status ?? null,
      note: mockAttendance.get(`${lesson.id}:${s.id}`)?.note ?? '',
    }))
    .sort((a, b) => a.studentName.localeCompare(b.studentName))
  return { ...lesson, attendance }
}

/**
 * Klassenbuch-Eintrag erstellen (POST /lessons): Fach, Datum, Thema, Hausaufgabe.
 * @param {{classId: number, subject: string, date: string, period?: number, topic: string, homework?: string}} data Eintragsdaten
 * @returns {Promise<Lesson>}
 * @throws {ApiError} 400 bei ungültigen Daten, 401/403 ohne Lehrer-Berechtigung
 */
export async function createLesson(data) {
  if (!USE_MOCK) {
    return request('/lessons', { method: 'POST', body: data, token: getToken() ?? undefined })
  }
  validateMockLesson(data)
  const className = mockClassName(data.classId)
  if (!className) throw new ApiError(400, `Klasse mit ID ${data.classId} existiert nicht.`)
  const lesson = {
    id: Math.max(0, ...mockLessons.map((l) => l.id)) + 1,
    classId: Number(data.classId),
    className,
    teacher: authState.user?.name ?? null,
    subject: data.subject.trim(),
    date: data.date,
    period: Number(data.period ?? 1),
    topic: data.topic.trim(),
    homework: (data.homework ?? '').trim(),
  }
  mockLessons.push(lesson)
  return { ...lesson }
}

/**
 * Klassenbuch-Eintrag bearbeiten (PUT /lessons/:id). Die Klasse bleibt unverändert.
 * @param {number | string} id Stunden-ID
 * @param {{subject: string, date: string, period?: number, topic: string, homework?: string}} data Neue Werte
 * @returns {Promise<Lesson>}
 * @throws {ApiError} 400 bei ungültigen Daten, 404 bei unbekannter Stunde
 */
export async function updateLesson(id, data) {
  if (!USE_MOCK) {
    return request(`/lessons/${encodeURIComponent(String(id))}`, {
      method: 'PUT',
      body: data,
      token: getToken() ?? undefined,
    })
  }
  const lesson = mockLessons.find((l) => l.id === Number(id))
  if (!lesson) throw new ApiError(404, 'Unterrichtsstunde nicht gefunden', 'NOT_FOUND')
  validateMockLesson(data)
  Object.assign(lesson, {
    subject: data.subject.trim(),
    date: data.date,
    period: Number(data.period ?? 1),
    topic: data.topic.trim(),
    homework: (data.homework ?? '').trim(),
  })
  return { ...lesson }
}

/**
 * Klassenbuch-Eintrag samt Anwesenheiten löschen (DELETE /lessons/:id).
 * @param {number | string} id Stunden-ID
 * @returns {Promise<null>}
 * @throws {ApiError} 404 bei unbekannter Stunde
 */
export async function deleteLesson(id) {
  if (!USE_MOCK) {
    return request(`/lessons/${encodeURIComponent(String(id))}`, {
      method: 'DELETE',
      token: getToken() ?? undefined,
    })
  }
  const numericId = Number(id)
  if (!mockLessons.some((l) => l.id === numericId)) {
    throw new ApiError(404, 'Unterrichtsstunde nicht gefunden', 'NOT_FOUND')
  }
  mockLessons = mockLessons.filter((l) => l.id !== numericId)
  for (const key of mockAttendance.keys()) {
    if (key.startsWith(`${numericId}:`)) mockAttendance.delete(key)
  }
  return null
}

/**
 * Anwesenheit/Fehlzeit eines Schülers in einer Stunde erfassen (PUT /lessons/:id/attendance, Upsert).
 * @param {number | string} lessonId Stunden-ID
 * @param {{studentId: number, status: string, note?: string}} data Anwesenheit
 * @returns {Promise<{lessonId: number, studentId: number, studentName: string, status: string, note: string}>}
 * @throws {ApiError} 400 bei ungültigem Status oder Schüler fremder Klasse, 404 bei unbekannter Stunde
 */
export async function setAttendance(lessonId, data) {
  if (!USE_MOCK) {
    return request(`/lessons/${encodeURIComponent(String(lessonId))}/attendance`, {
      method: 'PUT',
      body: data,
      token: getToken() ?? undefined,
    })
  }
  const lesson = mockLessons.find((l) => l.id === Number(lessonId))
  if (!lesson) throw new ApiError(404, 'Unterrichtsstunde nicht gefunden', 'NOT_FOUND')
  if (!STUDENT_STATUSES.includes(data.status)) {
    throw new ApiError(400, `Status muss einer von ${STUDENT_STATUSES.join(', ')} sein.`)
  }
  const { items } = await listStudents({ page: 1, limit: 10000, class: lesson.className })
  const student = items.find((s) => s.id === Number(data.studentId))
  if (!student) {
    throw new ApiError(400, 'Der Schüler gehört nicht zur Klasse dieser Unterrichtsstunde.')
  }
  const note = (data.note ?? '').trim()
  mockAttendance.set(`${lesson.id}:${student.id}`, { status: data.status, note })
  return {
    lessonId: lesson.id,
    studentId: student.id,
    studentName: student.name,
    status: data.status,
    note,
  }
}
