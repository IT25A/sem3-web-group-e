import { authedRequest, queryString } from './client'

/**
 * Schüler-API: `GET/POST /students`, `GET/PUT/DELETE /students/:id`.
 */

/**
 * Standard- bzw. Fallback-Klassen der Sekundarstufe I (7a–10c).
 * Dynamisch angelegte Klassen werden in den Ansichten ergänzend über `GET /classes` geladen.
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

/** @typedef {{id: number, name: string, class: string, birthdate: string, email: string, status: string}} Student */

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
 * Einzelnen Schüler inkl. Fehltagen aus dem Klassenbuch laden (GET /students/:id).
 * @param {number | string} id Schüler-ID
 * @returns {Promise<Student & {absences: object[]}>}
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
