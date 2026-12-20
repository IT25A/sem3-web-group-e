import { ApiError, request, USE_MOCK } from './client'
import { getToken } from '../stores/auth'

/**
 * Schüler-API (Endpoints 3–9 laut Contract). Aktuell liefern die Funktionen
 * bei `VITE_USE_MOCK !== 'false'` Mock-Daten; `VITE_USE_MOCK=false` schaltet
 * zentral auf das echte Backend um.
 */

/**
 * Verfügbare Schulklassen für Filter und Formulare.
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
export const ENTRY_TYPES = ['Fehlzeit', 'Krankheitstag', 'Termin', 'Gespräch', 'Note', 'Bemerkung']

/**
 * Eintragstypen, die im Fehlzeiten- und Terminkalender angezeigt und erfasst werden.
 * @type {readonly string[]}
 */
export const CALENDAR_ENTRY_TYPES = ['Fehlzeit', 'Krankheitstag', 'Termin', 'Gespräch']

/** @typedef {{id: number, name: string, class: string, birthdate: string, email: string, status: string}} Student */
/** @typedef {{id: number, type: string, date: string, note: string}} StudentEntry */
/** @typedef {{id: number, type: string, date: string, note: string, studentId: number, studentName: string, studentClass: string, isStatusFallback?: boolean}} CalendarEntry */

/** @type {Record<number, StudentEntry[]>} */
const mockEntries = {
  1: [
    { id: 1, type: 'Bemerkung', date: '2026-12-10', note: 'Referat sehr gut gehalten' },
    { id: 2, type: 'Note', date: '2026-12-12', note: 'Mathe-Test: 2+' },
  ],
  2: [{ id: 3, type: 'Fehlzeit', date: '2026-12-11', note: '1. Stunde entschuldigt' }],
  3: [{ id: 4, type: 'Fehlzeit', date: '2026-12-18', note: 'Zahnarzttermin vormittags' }],
  4: [{ id: 5, type: 'Gespräch', date: '2026-12-15', note: 'Lernentwicklungsgespräch mit Eltern' }],
  5: [{ id: 6, type: 'Termin', date: '2026-12-22', note: 'Nachschreibtermin Deutsch' }],
  9: [
    { id: 7, type: 'Krankheitstag', date: '2026-12-19', note: 'Krankmeldung telefonisch' },
    { id: 8, type: 'Krankheitstag', date: '2026-12-20', note: 'Weiterhin krank gemeldet' },
  ],
  13: [{ id: 9, type: 'Fehlzeit', date: '2026-12-14', note: 'Unentschuldigt in 3. und 4. Stunde' }],
  14: [{ id: 10, type: 'Termin', date: '2026-12-17', note: 'Schulpsychologische Beratung' }],
  16: [
    { id: 11, type: 'Krankheitstag', date: '2026-12-16', note: 'Attest liegt im Sekretariat vor' },
  ],
  17: [{ id: 12, type: 'Gespräch', date: '2026-12-21', note: 'Elterngespräch zur Klassenfahrt' }],
}

/** @type {Student[]} */
let mockStudents = [
  {
    id: 1,
    name: 'Lukas Bergmann',
    class: '7c',
    birthdate: '2013-03-12',
    email: 'lukas.bergmann@schule.de',
    status: 'anwesend',
  },
  {
    id: 2,
    name: 'Emilia Richter',
    class: '10a',
    birthdate: '2010-07-01',
    email: 'emilia.richter@schule.de',
    status: 'anwesend',
  },
  {
    id: 3,
    name: 'Jonas Krause',
    class: '8b',
    birthdate: '2012-11-23',
    email: 'jonas.krause@schule.de',
    status: 'entschuldigt',
  },
  {
    id: 4,
    name: 'Clara Neumann',
    class: '9c',
    birthdate: '2011-02-17',
    email: 'clara.neumann@schule.de',
    status: 'anwesend',
  },
  {
    id: 5,
    name: 'Felix Hartmann',
    class: '9a',
    birthdate: '2011-03-14',
    email: 'felix.hartmann@schule.de',
    status: 'entschuldigt',
  },
  {
    id: 6,
    name: 'Paul Zimmermann',
    class: '7b',
    birthdate: '2013-06-06',
    email: 'paul.zimmermann@schule.de',
    status: 'anwesend',
  },
  {
    id: 7,
    name: 'Maja Krüger',
    class: '10c',
    birthdate: '2010-06-28',
    email: 'maja.krueger@schule.de',
    status: 'anwesend',
  },
  {
    id: 8,
    name: 'Anna Müller',
    class: '10a',
    birthdate: '2010-12-31',
    email: 'anna.mueller@schule.de',
    status: 'anwesend',
  },
  {
    id: 9,
    name: 'Lukas Müller',
    class: '10b',
    birthdate: '2010-04-19',
    email: 'lukas.mueller@schule.de',
    status: 'krank',
  },
  {
    id: 10,
    name: 'Jürgen Weiß',
    class: '10a',
    birthdate: '2010-08-05',
    email: '',
    status: 'anwesend',
  },
  {
    id: 11,
    name: 'Özlem Kaya',
    class: '7c',
    birthdate: '2013-05-22',
    email: 'oezlem@schule.de',
    status: 'anwesend',
  },
  {
    id: 12,
    name: 'Maximilian-Alexander von Hohenstein',
    class: '8b',
    birthdate: '2012-01-30',
    email: 'maximilian@schule.de',
    status: 'anwesend',
  },
  {
    id: 13,
    name: 'Sophie Becker',
    class: '9a',
    birthdate: '2011-09-14',
    email: 'sophie@schule.de',
    status: 'unentschuldigt',
  },
  {
    id: 14,
    name: 'Timotheus Schneider',
    class: '9c',
    birthdate: '2011-03-08',
    email: 'tim@schule.de',
    status: 'entschuldigt',
  },
  {
    id: 15,
    name: 'Hannah Weber',
    class: '10c',
    birthdate: '2010-10-11',
    email: 'hannah@schule.de',
    status: 'anwesend',
  },
  {
    id: 16,
    name: 'Leon Fischer',
    class: '8c',
    birthdate: '2012-07-19',
    email: 'leon@schule.de',
    status: 'krank',
  },
  {
    id: 17,
    name: 'Mia Wagner',
    class: '10b',
    birthdate: '2010-04-02',
    email: 'mia@schule.de',
    status: 'entschuldigt',
  },
  {
    id: 18,
    name: 'Noah Hoffmann',
    class: '9b',
    birthdate: '2011-12-01',
    email: 'noah@schule.de',
    status: 'anwesend',
  },
]

/**
 * Schülerliste mit Pagination und Filtern (GET /students).
 * @param {{page?: number, limit?: number, class?: string, name?: string, status?: string}} [params]
 * @returns {Promise<{items: Student[], page: number, limit: number, total: number, totalPages?: number}>}
 * @throws {ApiError} Bei Netzwerk- oder Serverfehlern
 */
export async function listStudents({ page = 1, limit = 10, ...filter } = {}) {
  const safePage = Math.max(1, Math.trunc(Number(page) || 1))
  const safeLimit = Math.max(1, Math.trunc(Number(limit) || 10))
  const cleanFilter = {
    ...filter,
    name: typeof filter.name === 'string' ? filter.name.trim() : filter.name,
  }
  if (!USE_MOCK) {
    const params = Object.fromEntries(
      Object.entries({ page: safePage, limit: safeLimit, ...cleanFilter }).filter(
        ([, v]) => v !== '' && v !== undefined && v !== null,
      ),
    )
    const query = new URLSearchParams(params)
    return request(`/students?${query}`, { token: getToken() ?? undefined })
  }
  const nameQuery = (cleanFilter.name ?? '').toLowerCase()
  const items = mockStudents.filter(
    (s) =>
      (!cleanFilter.class || s.class === cleanFilter.class) &&
      (!cleanFilter.status || s.status === cleanFilter.status) &&
      (!nameQuery || s.name.toLowerCase().includes(nameQuery)),
  )
  return {
    items: items.slice((safePage - 1) * safeLimit, safePage * safeLimit).map((s) => ({ ...s })),
    page: safePage,
    limit: safeLimit,
    total: items.length,
    totalPages: Math.max(1, Math.ceil(items.length / safeLimit)),
  }
}

/**
 * Kennzahlen für Startseite und Statistik (GET /students/stats).
 * @returns {Promise<{total: number, notPresent: number, perClass: Record<string, number>, perStatus: Record<string, number>, latest: Student[]}>}
 * @throws {ApiError} Bei Netzwerk- oder Serverfehlern
 */
export async function getStudentStats() {
  if (!USE_MOCK) return request('/students/stats', { token: getToken() ?? undefined })
  const perClass = {}
  const perStatus = Object.fromEntries(STUDENT_STATUSES.map((st) => [st, 0]))
  for (const s of mockStudents) {
    perClass[s.class] = (perClass[s.class] ?? 0) + 1
    perStatus[s.status] = (perStatus[s.status] ?? 0) + 1
  }
  return {
    total: mockStudents.length,
    notPresent: mockStudents.filter((s) => s.status !== 'anwesend').length,
    perClass,
    perStatus,
    latest: [...mockStudents]
      .sort((a, b) => b.id - a.id)
      .slice(0, 5)
      .map((s) => ({ ...s })),
  }
}

/**
 * Einzelnen Schüler inkl. Schüler-Einträgen laden (GET /students/:id).
 * @param {number | string} id Schüler-ID
 * @returns {Promise<Student & {entries: StudentEntry[]}>}
 * @throws {ApiError} Wenn der Schüler nicht existiert (404) oder ein Serverfehler auftritt
 */
export async function getStudent(id) {
  if (!USE_MOCK) {
    return request(`/students/${encodeURIComponent(String(id))}`, {
      token: getToken() ?? undefined,
    })
  }
  const student = mockStudents.find((s) => s.id === Number(id))
  if (!student) throw new ApiError(404, 'Nicht gefunden', 'NOT_FOUND')
  return { ...student, entries: (mockEntries[student.id] ?? []).map((e) => ({ ...e })) }
}

/**
 * Schüler anlegen (POST /students).
 * @param {Omit<Student, 'id'>} data Schülerdaten
 * @returns {Promise<Student>}
 * @throws {ApiError} Bei Validierungs- oder Auth-Fehlern
 */
export async function createStudent(data) {
  if (!USE_MOCK)
    return request('/students', { method: 'POST', body: data, token: getToken() ?? undefined })
  const student = { id: Math.max(0, ...mockStudents.map((s) => s.id)) + 1, ...data }
  mockStudents.push(student)
  return { ...student }
}

/**
 * Schüler ändern (PUT /students/:id).
 * @param {number | string} id Schüler-ID
 * @param {Omit<Student, 'id'>} data Aktualisierte Schülerdaten
 * @returns {Promise<Student>}
 * @throws {ApiError} Wenn der Schüler nicht existiert (404) oder Auth/Validierung fehlschlägt
 */
export async function updateStudent(id, data) {
  if (!USE_MOCK) {
    return request(`/students/${encodeURIComponent(String(id))}`, {
      method: 'PUT',
      body: data,
      token: getToken() ?? undefined,
    })
  }
  const numericId = Number(id)
  const index = mockStudents.findIndex((s) => s.id === numericId)
  if (index < 0) throw new ApiError(404, 'Nicht gefunden', 'NOT_FOUND')
  mockStudents[index] = { id: numericId, ...data }
  return { ...mockStudents[index] }
}

/**
 * Schüler löschen (DELETE /students/:id).
 * @param {number | string} id Schüler-ID
 * @returns {Promise<null>}
 * @throws {ApiError} Wenn der Schüler nicht existiert (404) oder Auth/Serverfehler auftreten
 */
export async function deleteStudent(id) {
  if (!USE_MOCK) {
    return request(`/students/${encodeURIComponent(String(id))}`, {
      method: 'DELETE',
      token: getToken() ?? undefined,
    })
  }
  const numericId = Number(id)
  const exists = mockStudents.some((s) => s.id === numericId)
  if (!exists) throw new ApiError(404, 'Nicht gefunden', 'NOT_FOUND')
  mockStudents = mockStudents.filter((s) => s.id !== numericId)
  delete mockEntries[numericId]
  return null
}

/**
 * Schüler-Eintrag für einen Schüler anlegen (POST /students/:id/entries).
 * @param {number | string} studentId Schüler-ID
 * @param {Omit<StudentEntry, 'id'>} data Eintragsdaten
 * @returns {Promise<StudentEntry>}
 * @throws {ApiError} Wenn der Schüler nicht existiert (404) oder Auth/Validierung fehlschlägt
 */
export async function addStudentEntry(studentId, data) {
  if (!USE_MOCK) {
    return request(`/students/${encodeURIComponent(String(studentId))}/entries`, {
      method: 'POST',
      body: data,
      token: getToken() ?? undefined,
    })
  }
  const numericId = Number(studentId)
  const student = mockStudents.find((s) => s.id === numericId)
  if (!student) throw new ApiError(404, 'Nicht gefunden', 'NOT_FOUND')
  const allIds = Object.values(mockEntries)
    .flat()
    .map((e) => e.id)
  const entry = { id: Math.max(0, ...allIds) + 1, ...data }
  if (!mockEntries[numericId]) mockEntries[numericId] = []
  mockEntries[numericId].push(entry)
  return { ...entry }
}

/**
 * Lädt alle Schüler inkl. ihrer Einträge für die Kalenderansicht ausschließlich über
 * bestehende Endpoints (`GET /students` und `GET /students/:id`).
 * @returns {Promise<{students: Student[], entries: CalendarEntry[]}>} Schülerliste und sortierte Kalendereinträge
 * @throws {ApiError} Wenn die Schülerliste nicht geladen werden kann
 */
export async function listStudentCalendarData() {
  const firstPage = await listStudents({ page: 1, limit: 100 })
  const allStudents = [...firstPage.items]
  const totalPages = Math.min(10, Math.ceil((firstPage.total ?? allStudents.length) / 100))

  for (let p = 2; p <= totalPages; p++) {
    const next = await listStudents({ page: p, limit: 100 })
    if (!next.items.length) break
    allStudents.push(...next.items)
  }

  const detailResults = await Promise.allSettled(
    allStudents.map((s) => (Array.isArray(s.entries) ? Promise.resolve(s) : getStudent(s.id))),
  )

  /** @type {CalendarEntry[]} */
  const entries = []
  detailResults.forEach((result, index) => {
    if (result.status !== 'fulfilled') return
    const student = allStudents[index]
    const studentEntries = Array.isArray(result.value?.entries) ? result.value.entries : []
    for (const entry of studentEntries) {
      entries.push({
        ...entry,
        studentId: student.id,
        studentName: student.name,
        studentClass: student.class,
      })
    }
  })

  entries.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  return { students: allStudents, entries }
}
