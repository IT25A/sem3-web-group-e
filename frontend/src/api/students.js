import { request } from './client'

/**
 * Schüler-API (Endpoints 3–8 laut Contract). Aktuell liefern die Funktionen
 * Mock-Daten; `USE_MOCK = false` schaltet auf das echte Backend um.
 */
const USE_MOCK = true

/** @typedef {{id: number, name: string, class: string, birthdate: string, email: string, status: string}} Student */

/** @type {Student[]} */
let mockStudents = [
  {
    id: 1,
    name: 'Anna Beispiel',
    class: '10a',
    birthdate: '2010-03-12',
    email: 'anna@schule.de',
    status: 'aktiv',
  },
  {
    id: 2,
    name: 'Ben Muster',
    class: '10a',
    birthdate: '2010-07-01',
    email: 'ben@schule.de',
    status: 'aktiv',
  },
  {
    id: 3,
    name: 'Cem Test',
    class: '10b',
    birthdate: '2009-11-23',
    email: 'cem@schule.de',
    status: 'beurlaubt',
  },
]

/**
 * Schülerliste mit Pagination und Filtern (GET /students).
 * @param {{page?: number, limit?: number, class?: string, name?: string, status?: string}} [params]
 * @returns {Promise<{items: Student[], page: number, limit: number, total: number}>}
 */
export async function listStudents({ page = 1, limit = 10, ...filter } = {}) {
  if (!USE_MOCK) {
    const query = new URLSearchParams({ page, limit, ...filter })
    return request(`/students?${query}`)
  }
  const items = mockStudents.filter(
    (s) =>
      (!filter.class || s.class === filter.class) &&
      (!filter.status || s.status === filter.status) &&
      (!filter.name || s.name.toLowerCase().includes(filter.name.toLowerCase())),
  )
  return { items: items.slice((page - 1) * limit, page * limit), page, limit, total: items.length }
}

/**
 * Einzelnen Schüler laden (GET /students/:id).
 * @param {number} id
 * @returns {Promise<Student>}
 */
export async function getStudent(id) {
  if (!USE_MOCK) return request(`/students/${id}`)
  const student = mockStudents.find((s) => s.id === Number(id))
  if (!student) throw new Error('Nicht gefunden')
  return student
}

/**
 * Schüler anlegen (POST /students).
 * @param {Omit<Student, 'id'>} data
 * @returns {Promise<Student>}
 */
export async function createStudent(data) {
  if (!USE_MOCK) return request('/students', { method: 'POST', body: data })
  const student = { id: Math.max(0, ...mockStudents.map((s) => s.id)) + 1, ...data }
  mockStudents.push(student)
  return student
}

/**
 * Schüler ändern (PUT /students/:id).
 * @param {number} id
 * @param {Omit<Student, 'id'>} data
 * @returns {Promise<Student>}
 */
export async function updateStudent(id, data) {
  if (!USE_MOCK) return request(`/students/${id}`, { method: 'PUT', body: data })
  const index = mockStudents.findIndex((s) => s.id === Number(id))
  if (index < 0) throw new Error('Nicht gefunden')
  mockStudents[index] = { id: Number(id), ...data }
  return mockStudents[index]
}

/**
 * Schüler löschen (DELETE /students/:id).
 * @param {number} id
 * @returns {Promise<null>}
 */
export async function deleteStudent(id) {
  if (!USE_MOCK) return request(`/students/${id}`, { method: 'DELETE' })
  mockStudents = mockStudents.filter((s) => s.id !== Number(id))
  return null
}
