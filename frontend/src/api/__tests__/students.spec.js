import { describe, it, expect } from 'vitest'
import { listStudents, getStudent, createStudent, updateStudent, deleteStudent } from '../students'

describe('students (Mock)', () => {
  it('filtert nach Klasse und paginiert', async () => {
    const res = await listStudents({ class: '10a', limit: 1 })
    expect(res.total).toBe(3)
    expect(res.items).toHaveLength(1)
  })

  it('filtert nach Name (ohne Groß-/Kleinschreibung)', async () => {
    const res = await listStudents({ name: 'MESSI' })
    expect(res.items.map((s) => s.name)).toEqual(['Lionel Messi'])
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
})
