import { authedRequest, queryString } from './client'

/**
 * Schüler-API: `GET/POST /students`, `GET/PUT/DELETE /students/:id`, `POST /students/:id/entries`.
 */

/**
 * Klassen, die im Schülerformular und im Filter der Schülerliste angeboten werden.
 * Weitere Klassen lassen sich auf `/classes` anlegen und befüllen.
 * @type {readonly string[]}
 */
export const STUDENT_CLASSES = [
  '7a',
  '7b',
  '7c',
  '8a',
  '8b',
  '8c',
  '9a',
  '9b',
  '9c',
  '10a',
  '10b',
  '10c',
]

/**
 * Mögliche Anwesenheitswerte eines Schülers (Stand: heute).
 * @type {readonly string[]}
 */
export const STUDENT_STATUSES = ['anwesend', 'krank', 'entschuldigt', 'unentschuldigt']

/**
 * Mögliche Typen für Schüler-Einträge.
 * @type {readonly string[]}
 */
export const ENTRY_TYPES = ['Fehlzeit', 'Note', 'Bemerkung']

/** @typedef {{id: number, name: string, class: string, birthdate: string, email: string, status: string}} Student */
/** @typedef {{id: number, type: string, date: string, note: string}} StudentEntry */

/**
 * Schülerliste mit Pagination und Filtern (GET /students).
 * @param {{page?: number, limit?: number, class?: string, name?: string, status?: string}} [params]
 * @returns {Promise<{items: Student[], page: number, limit: number, total: number, totalPages: number}>}
 * @throws {ApiError} Bei Netzwerk- oder Serverfehlern
 */
export function listStudents({ page = 1, limit = 10, name, ...filter } = {}) {
  const trimmed = typeof name === 'string' ? name.trim() : name
  return authedRequest(`/students?${queryString({ page, limit, ...filter, name: trimmed })}`)
}

/**
 * Einzelnen Schüler inkl. Einträgen und Fehltagen laden (GET /students/:id).
 * @param {number | string} id Schüler-ID
 * @returns {Promise<Student & {entries: StudentEntry[], absences?: object[]}>}
 * @throws {ApiError} 404, wenn der Schüler nicht existiert
 */
export function getStudent(id) {
  return authedRequest(`/students/${encodeURIComponent(String(id))}`)
}

/**
 * Schüler anlegen (POST /students).
 * @param {Omit<Student, 'id'>} data Schülerdaten
 * @returns {Promise<Student>}
 * @throws {ApiError} Bei Validierungs- oder Auth-Fehlern
 */
export function createStudent(data) {
  return authedRequest('/students', { method: 'POST', body: data })
}

/**
 * Schüler ändern (PUT /students/:id).
 * @param {number | string} id Schüler-ID
 * @param {Omit<Student, 'id'>} data Aktualisierte Schülerdaten
 * @returns {Promise<Student>}
 * @throws {ApiError} 404, wenn der Schüler nicht existiert, oder Auth-/Validierungsfehler
 */
export function updateStudent(id, data) {
  return authedRequest(`/students/${encodeURIComponent(String(id))}`, { method: 'PUT', body: data })
}

/**
 * Schüler löschen (DELETE /students/:id).
 * @param {number | string} id Schüler-ID
 * @returns {Promise<null>}
 * @throws {ApiError} 404, wenn der Schüler nicht existiert, oder Auth-/Serverfehler
 */
export function deleteStudent(id) {
  return authedRequest(`/students/${encodeURIComponent(String(id))}`, { method: 'DELETE' })
}

/**
 * Schüler-Eintrag anlegen (POST /students/:id/entries).
 * @param {number | string} studentId Schüler-ID
 * @param {Omit<StudentEntry, 'id'>} data Eintragsdaten
 * @returns {Promise<StudentEntry>}
 * @throws {ApiError} 404, wenn der Schüler nicht existiert, oder Auth-/Validierungsfehler
 */
export function addStudentEntry(studentId, data) {
  return authedRequest(`/students/${encodeURIComponent(String(studentId))}/entries`, {
    method: 'POST',
    body: data,
  })
}
