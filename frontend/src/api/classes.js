import { ApiError, request, USE_MOCK } from './client'
import { getToken } from '../stores/auth'
import { createStudent, listStudents, STUDENT_CLASSES } from './students'

/**
 * Klassen-API: `GET/POST /classes`, `GET/POST /classes/:id/students`.
 * Im Mock-Modus (`VITE_USE_MOCK !== 'false'`) werden die Daten aus dem Schüler-Mock abgeleitet.
 */

/** @typedef {{id: number, name: string, studentCount: number}} SchoolClass */

/** Sortiert Klassen nach Jahrgang und Buchstabe (7a, 7b, …, 10c). */
const byGrade = (a, b) =>
  parseInt(a.name, 10) - parseInt(b.name, 10) || a.name.localeCompare(b.name)

let mockClasses = STUDENT_CLASSES.map((name, index) => ({ id: index + 1, name }))

/**
 * Liefert die Mock-ID einer Klasse anhand ihres Namens (nur Mock-Modus, z. B. für Stundenpläne).
 * @param {string} name Klassenname, z. B. `10a`
 * @returns {number} Klassen-ID oder 0
 */
export function mockClassId(name) {
  return mockClasses.find((c) => c.name === name)?.id ?? 0
}

/**
 * Liefert den Namen einer Klasse anhand ihrer Mock-ID (nur Mock-Modus).
 * @param {number | string} id Klassen-ID
 * @returns {string | undefined} Klassenname oder `undefined`
 */
export function mockClassName(id) {
  return mockClasses.find((c) => c.id === Number(id))?.name
}

/**
 * Alle Klassen inklusive Schülerzahl (GET /classes).
 * @returns {Promise<SchoolClass[]>}
 * @throws {ApiError} Bei Netzwerk- oder Serverfehlern
 */
export async function listClasses() {
  if (!USE_MOCK) return request('/classes', { token: getToken() ?? undefined })
  const { items } = await listStudents({ page: 1, limit: 10000 })
  return [...mockClasses]
    .sort(byGrade)
    .map((c) => ({ ...c, studentCount: items.filter((s) => s.class === c.name).length }))
}

/**
 * Neue Klasse anlegen (POST /classes), z. B. `7d`.
 * @param {string} name Klassenname aus Jahrgang und Buchstabe
 * @returns {Promise<SchoolClass>}
 * @throws {ApiError} 400 bei ungültigem Namen, 409 bei Duplikat, 401/403 ohne Berechtigung
 */
export async function createClass(name) {
  if (!USE_MOCK) {
    return request('/classes', { method: 'POST', body: { name }, token: getToken() ?? undefined })
  }
  const clean = name.trim().toLowerCase()
  if (!/^\d{1,2}[a-z]$/.test(clean)) {
    throw new ApiError(400, 'Klassenname muss aus Jahrgang und Buchstabe bestehen (z. B. 7a, 10c).')
  }
  if (mockClasses.some((c) => c.name === clean)) {
    throw new ApiError(409, `Klasse ${clean} existiert bereits.`, 'CLASS_EXISTS')
  }
  const created = { id: Math.max(0, ...mockClasses.map((c) => c.id)) + 1, name: clean }
  mockClasses.push(created)
  return { ...created, studentCount: 0 }
}

/**
 * Leere Klasse löschen (DELETE /classes/:id).
 * @param {number | string} id Klassen-ID
 * @returns {Promise<null>}
 * @throws {ApiError} 404 bei unbekannter Klasse, 409 solange die Klasse noch Schüler enthält
 */
export async function deleteClass(id) {
  if (!USE_MOCK) {
    return request(`/classes/${encodeURIComponent(String(id))}`, {
      method: 'DELETE',
      token: getToken() ?? undefined,
    })
  }
  const found = mockClasses.find((c) => c.id === Number(id))
  if (!found) throw new ApiError(404, 'Klasse nicht gefunden', 'NOT_FOUND')
  const { total } = await listStudents({ page: 1, limit: 1, class: found.name })
  if (total > 0) throw new ApiError(409, 'Klasse enthält noch Schüler.', 'CLASS_NOT_EMPTY')
  mockClasses = mockClasses.filter((c) => c.id !== found.id)
  return null
}

/**
 * Schüler einer Klasse mit Pagination und Filtern (GET /classes/:id/students).
 * @param {number | string} classId Klassen-ID
 * @param {{page?: number, limit?: number, name?: string, status?: string}} [params]
 * @returns {Promise<{items: import('./students').Student[], page: number, limit: number, total: number, totalPages: number}>}
 * @throws {ApiError} 404, wenn die Klasse nicht existiert
 */
export async function listClassStudents(classId, { page = 1, limit = 100, name, status } = {}) {
  if (!USE_MOCK) {
    const query = new URLSearchParams(
      Object.entries({ page, limit, name, status }).filter(([, v]) => v !== '' && v != null),
    )
    return request(`/classes/${encodeURIComponent(String(classId))}/students?${query}`, {
      token: getToken() ?? undefined,
    })
  }
  const found = mockClasses.find((c) => c.id === Number(classId))
  if (!found) throw new ApiError(404, 'Klasse nicht gefunden', 'NOT_FOUND')
  return listStudents({ page, limit, name, status, class: found.name })
}

/**
 * Schüler direkt in einer Klasse anlegen (POST /classes/:id/students).
 * @param {number | string} classId Klassen-ID
 * @param {{name: string, birthdate: string, email?: string, status?: string}} data Schülerdaten
 * @returns {Promise<import('./students').Student>}
 * @throws {ApiError} 400 bei ungültigen Daten, 404 bei unbekannter Klasse, 401/403 ohne Berechtigung
 */
export async function addClassStudent(classId, data) {
  if (!USE_MOCK) {
    return request(`/classes/${encodeURIComponent(String(classId))}/students`, {
      method: 'POST',
      body: data,
      token: getToken() ?? undefined,
    })
  }
  const found = mockClasses.find((c) => c.id === Number(classId))
  if (!found) throw new ApiError(404, 'Klasse nicht gefunden', 'NOT_FOUND')
  return createStudent({ email: '', status: 'anwesend', ...data, class: found.name })
}
