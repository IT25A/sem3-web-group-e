import { authedRequest, queryString } from './client'

/**
 * Klassenbuch-API: `GET/POST /lessons`, `GET/PUT /lessons/:id`, `PUT /lessons/:id/attendance`.
 */

/**
 * Unterrichtsstunden einer Klasse, optional eines Tages (GET /lessons?classId=&date=).
 * @param {{classId?: number | string, date?: string}} [filter]
 * @returns {Promise<Array<{id: number, classId: number, className: string, teacher: string | null, subject: string, date: string, period: number, topic: string, homework: string}>>}
 */
export function listLessons({ classId, date } = {}) {
  return authedRequest(`/lessons?${queryString({ classId, date })}`)
}

/**
 * Eine Stunde inklusive Anwesenheit aller Schüler (GET /lessons/:id; `status: null` = nicht erfasst).
 * @param {number | string} id Stunden-ID
 * @returns {Promise<object>}
 */
export function getLesson(id) {
  return authedRequest(`/lessons/${id}`)
}

/**
 * Klassenbuch-Eintrag erstellen (POST /lessons).
 * @param {{classId: number, subject: string, date: string, period?: number, topic: string, homework?: string}} data
 * @returns {Promise<object>} Angelegte Stunde
 */
export function createLesson(data) {
  return authedRequest('/lessons', { method: 'POST', body: data })
}

/**
 * Klassenbuch-Eintrag bearbeiten (PUT /lessons/:id).
 * @param {number | string} id Stunden-ID
 * @param {{subject: string, date: string, period?: number, topic: string, homework?: string}} data
 * @returns {Promise<object>} Geänderte Stunde
 */
export function updateLesson(id, data) {
  return authedRequest(`/lessons/${id}`, { method: 'PUT', body: data })
}

/**
 * Stunde samt Anwesenheit löschen (DELETE /lessons/:id).
 * @param {number | string} id Stunden-ID
 * @returns {Promise<null>}
 * @throws {ApiError} 404, wenn die Stunde nicht existiert
 */
export function deleteLesson(id) {
  return authedRequest(`/lessons/${id}`, { method: 'DELETE' })
}

/**
 * Anwesenheit eines Schülers in einer Stunde erfassen (PUT /lessons/:id/attendance).
 * @param {number | string} lessonId Stunden-ID
 * @param {{studentId: number, status: string, note?: string}} data
 * @returns {Promise<object>}
 */
export function setAttendance(lessonId, data) {
  return authedRequest(`/lessons/${lessonId}/attendance`, { method: 'PUT', body: data })
}
