import { vi } from 'vitest'
import * as studentsApi from '../api/students'
import { ApiError } from '../api/client'

export const LUKAS = {
  id: 1,
  name: 'Lukas Bergmann',
  class: '7c',
  birthdate: '2013-03-12',
  email: 'lukas.bergmann@schule.de',
  status: 'anwesend',
  entries: [{ id: 1, type: 'Bemerkung', date: '2026-12-01', note: 'Referat sehr gut gehalten' }],
  absences: [],
}

export const EMILIA = { ...LUKAS, id: 2, name: 'Emilia Richter', class: '10a', entries: [] }

/** Ersetzt `getStudent` durch eine Fake-Antwort für die IDs 1 und 2 (sonst 404). */
export function mockGetStudent() {
  return vi.spyOn(studentsApi, 'getStudent').mockImplementation(async (id) => {
    const student = [LUKAS, EMILIA].find((s) => s.id === Number(id))
    if (!student) throw new ApiError(404, 'Not Found')
    return structuredClone(student)
  })
}
