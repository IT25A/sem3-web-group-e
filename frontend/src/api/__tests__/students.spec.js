import { describe, it, expect } from 'vitest'
import {
  listStudents,
  getStudent,
  createStudent,
  updateStudent,
  deleteStudent,
  addStudentEntry,
  getStudentStats,
  listStudentCalendarData,
  CALENDAR_ENTRY_TYPES,
  ENTRY_TYPES,
} from '../students'

describe('students (Mock)', () => {
  it('filtert nach Klasse und paginiert', async () => {
    const res = await listStudents({ class: '10a', limit: 1 })
    expect(res.total).toBe(3)
    expect(res.items).toHaveLength(1)
  })

  it('filtert nach Name (ohne Groß-/Kleinschreibung)', async () => {
    const res = await listStudents({ name: 'RICHTER' })
    expect(res.items.map((s) => s.name)).toEqual(['Emilia Richter'])
  })

  it('legt an, ändert und löscht einen Schüler', async () => {
    const data = {
      name: 'Dora',
      class: '10c',
      birthdate: '2010-01-01',
      email: 'd@s.de',
      status: 'anwesend',
    }
    const created = await createStudent(data)
    expect((await getStudent(created.id)).name).toBe('Dora')
    await updateStudent(created.id, { ...data, name: 'Dora X' })
    expect((await getStudent(created.id)).name).toBe('Dora X')
    await deleteStudent(created.id)
    await expect(getStudent(created.id)).rejects.toThrow('Nicht gefunden')
  })

  it('fügt einem Schüler einen Eintrag hinzu', async () => {
    const entry = await addStudentEntry(1, {
      type: 'Bemerkung',
      date: '2026-12-15',
      note: 'Hausaufgaben nachgereicht',
    })
    expect(entry.id).toBeGreaterThan(0)
    const student = await getStudent(1)
    expect(student.entries.some((e) => e.note === 'Hausaufgaben nachgereicht')).toBe(true)
    await expect(
      addStudentEntry(9999, { type: 'Note', date: '2026-12-15', note: 'Test' }),
    ).rejects.toThrow('Nicht gefunden')
  })
  it('liefert Kennzahlen für Startseite und Statistik', async () => {
    const stats = await getStudentStats()
    expect(stats.total).toBeGreaterThan(0)
    expect(stats.perClass['10a']).toBeGreaterThan(0)
    expect(Object.values(stats.perStatus).reduce((a, b) => a + b, 0)).toBe(stats.total)
    expect(stats.latest.length).toBeLessThanOrEqual(5)
  })

  it('wirft ApiError 404 beim Löschen einer unbekannten ID und normalisiert Pagination', async () => {
    await expect(deleteStudent(9999)).rejects.toMatchObject({ status: 404 })

    const res = await listStudents({ page: -3, limit: 0 })
    expect(res.page).toBe(1)
    expect(res.limit).toBe(10)

    const copy = res.items[0]
    copy.name = 'Verändert'
    const fresh = await getStudent(copy.id)
    expect(fresh.name).not.toBe('Verändert')
  })

  it('liefert Kalenderdaten inklusive Schülerinfos und erweiterten Eintragstypen', async () => {
    expect(ENTRY_TYPES[0]).toBe('Fehlzeit')
    expect(CALENDAR_ENTRY_TYPES).toEqual(['Fehlzeit', 'Krankheitstag', 'Termin', 'Gespräch'])
    for (const calType of CALENDAR_ENTRY_TYPES) {
      expect(ENTRY_TYPES).toContain(calType)
    }

    const before = await listStudentCalendarData()
    expect(before.students).toHaveLength(18)
    expect(before.entries.length).toBeGreaterThan(0)
    expect(before.entries.every((e) => e.studentId && e.studentName && e.studentClass)).toBe(true)

    for (let i = 1; i < before.entries.length; i++) {
      expect(
        before.entries[i].date.localeCompare(before.entries[i - 1].date),
      ).toBeGreaterThanOrEqual(0)
    }

    const added = await addStudentEntry(6, {
      type: 'Gespräch',
      date: '2026-12-23',
      note: 'Beratung vor den Ferien',
    })
    const after = await listStudentCalendarData()
    expect(
      after.entries.some((e) => e.id === added.id && e.studentName === 'Paul Zimmermann'),
    ).toBe(true)
  })
})
