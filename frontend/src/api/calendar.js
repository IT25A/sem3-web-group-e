import { authedRequest, queryString } from './client'

/**
 * Kalender-API: `GET /calendar` sowie `POST/DELETE /appointments`.
 */

/**
 * Fehltage und Termine für angemeldete Lehrkräfte abrufen (GET /calendar).
 * Filterbar nach Klasse, Schüler und Zeitraum.
 * @param {{classId?: number | string, studentId?: number | string, from?: string, to?: string}} [filter]
 * @returns {Promise<{events: Array<{id: string, type: 'absence' | 'appointment', kind: string, date: string, startTime: string, endTime: string, title: string, note: string, className: string, studentId: number | null, studentName: string | null, status: string | null, appointmentId: number | null}>}>}
 */
export function getCalendar(filter = {}) {
  const qs = queryString(filter)
  return authedRequest(qs ? `/calendar?${qs}` : '/calendar')
}

/**
 * Termin anlegen (POST /appointments): mit `studentId` ein Elternsprechtag, ohne ein Klassentermin.
 * @param {{classId: number, studentId?: number | null, date: string, startTime?: string, endTime?: string, title: string, note?: string}} data
 * @returns {Promise<object>} Angelegter Termin
 */
export function createAppointment(data) {
  return authedRequest('/appointments', { method: 'POST', body: data })
}

/**
 * Termin löschen (DELETE /appointments/:id).
 * @param {number | string} id Termin-ID
 * @returns {Promise<null>}
 */
export function deleteAppointment(id) {
  return authedRequest(`/appointments/${id}`, { method: 'DELETE' })
}
