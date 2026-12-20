import { authedRequest, queryString } from './client'

/**
 * Klassen-API: `GET/POST /classes` und `GET/POST /classes/:id/students`.
 */

/**
 * Alle Klassen mit Schülerzahl (GET /classes).
 * @returns {Promise<Array<{id: number, name: string, studentCount: number}>>}
 */
export function listClasses() {
  return authedRequest('/classes')
}

/**
 * Neue Klasse anlegen (POST /classes), z. B. `7d`.
 * @param {string} name Klassenname
 * @returns {Promise<{id: number, name: string, studentCount: number}>}
 */
export function createClass(name) {
  return authedRequest('/classes', { method: 'POST', body: { name } })
}

/**
 * Schüler einer Klasse (GET /classes/:id/students).
 * @param {number | string} classId Klassen-ID
 * @param {{page?: number, limit?: number, name?: string, status?: string}} [params]
 * @returns {Promise<{items: object[], page: number, limit: number, total: number, totalPages: number}>}
 */
export function listClassStudents(classId, { page = 1, limit = 100, name, status } = {}) {
  return authedRequest(`/classes/${classId}/students?${queryString({ page, limit, name, status })}`)
}

/**
 * Schüler in einer Klasse anlegen (POST /classes/:id/students).
 * @param {number | string} classId Klassen-ID
 * @param {{name: string, birthdate: string, email?: string}} data Schülerdaten
 * @returns {Promise<object>} Angelegter Schüler
 */
export function addClassStudent(classId, data) {
  return authedRequest(`/classes/${classId}/students`, { method: 'POST', body: data })
}
