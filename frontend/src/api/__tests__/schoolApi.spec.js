import { beforeEach, describe, expect, it } from 'vitest'
import {
  addClassStudent,
  createClass,
  deleteClass,
  listClasses,
  listClassStudents,
} from '../classes'
import { createAppointment, deleteAppointment, getCalendar, updateAppointment } from '../calendar'
import {
  createLesson,
  deleteLesson,
  getLesson,
  listLessons,
  setAttendance,
  updateLesson,
} from '../lessons'
import { clearSession, setSession } from '../../stores/auth'

const teacher = {
  name: 'Max Mustermann',
  email: 'lehrer@schule.de',
  subject: 'Mathe',
  role: 'Lehrer',
}
const pupil = { name: 'Hans Meyer', email: 'schueler@schule.de', subject: '', role: 'Schueler' }

const login = (user) => setSession({ user, token: `tok-${user.role}` })
const classId = async (name) => (await listClasses()).find((c) => c.name === name).id

beforeEach(() => {
  localStorage.clear()
  clearSession()
})

describe('classes (Mock)', () => {
  it('listet Klassen nach Jahrgang sortiert mit Schülerzahl', async () => {
    const classes = await listClasses()
    expect(classes.map((c) => c.name).slice(0, 2)).toEqual(['7a', '7b'])
    expect(classes.at(-1).name).toBe('10c')
    expect(classes.find((c) => c.name === '10a').studentCount).toBeGreaterThanOrEqual(4)
  })

  it('legt Klassen an und weist Duplikate sowie ungültige Namen ab', async () => {
    const created = await createClass(' 7D ')
    expect(created).toMatchObject({ name: '7d', studentCount: 0 })
    await expect(createClass('7d')).rejects.toMatchObject({ status: 409 })
    await expect(createClass('Klasse 7')).rejects.toMatchObject({ status: 400 })
  })

  it('löscht nur leere Klassen', async () => {
    const created = await createClass('9y')
    expect(await deleteClass(created.id)).toBeNull()
    expect((await listClasses()).some((c) => c.name === '9y')).toBe(false)
    await expect(deleteClass(created.id)).rejects.toMatchObject({ status: 404 })
    await expect(deleteClass(await classId('10a'))).rejects.toMatchObject({ status: 409 })
  })

  it('listet und ergänzt Schüler einer Klasse; unbekannte Klassen liefern 404', async () => {
    const id = await classId('10a')
    const before = await listClassStudents(id)
    expect(before.items.every((s) => s.class === '10a')).toBe(true)

    const added = await addClassStudent(id, { name: 'Neu Hinzu', birthdate: '2013-01-01' })
    expect(added).toMatchObject({ class: '10a', status: 'anwesend', email: '' })
    expect((await listClassStudents(id)).total).toBe(before.total + 1)

    await expect(listClassStudents(9999)).rejects.toMatchObject({ status: 404 })
    await expect(addClassStudent(9999, { name: 'X' })).rejects.toMatchObject({ status: 404 })
  })
})

describe('lessons (Mock)', () => {
  it('filtert den Stundenplan nach Klasse, Datum und Fach', async () => {
    const id = await classId('10a')
    const day = await listLessons({ classId: id, date: '2026-12-11' })
    expect(day.map((l) => [l.period, l.subject])).toEqual([
      [1, 'Mathematik'],
      [2, 'Deutsch'],
    ])
    expect((await listLessons({ subject: 'mathe' })).length).toBe(2)
    expect(await listLessons({ classId: id, date: '2020-01-01' })).toEqual([])
  })

  it('liefert Anwesenheit aller Schüler (null = nicht erfasst)', async () => {
    const lesson = await getLesson(1)
    const hans = lesson.attendance.find((a) => a.studentName === 'Hans Meyer')
    expect(hans).toMatchObject({ status: 'krank', note: 'Grippe' })
    const created = await createLesson({
      classId: await classId('10a'),
      subject: 'Kunst',
      date: '2026-12-15',
      topic: 'Skizzen',
    })
    expect((await getLesson(created.id)).attendance.every((a) => a.status === null)).toBe(true)
    await expect(getLesson(999)).rejects.toMatchObject({ status: 404 })
  })

  it('erstellt, ändert und löscht Einträge inklusive Validierung', async () => {
    const id = await classId('7c')
    const lesson = await createLesson({
      classId: id,
      subject: 'Sport',
      date: '2026-12-16',
      topic: 'Ausdauer',
      homework: 'trinken',
    })
    expect(lesson).toMatchObject({ className: '7c', period: 1, homework: 'trinken' })

    const updated = await updateLesson(lesson.id, {
      subject: 'Sport',
      date: '2026-12-17',
      period: 4,
      topic: 'Kraft',
    })
    expect(updated).toMatchObject({ date: '2026-12-17', period: 4, homework: '' })

    await expect(
      createLesson({ classId: id, subject: '', date: 'x', topic: '' }),
    ).rejects.toMatchObject({ status: 400 })
    await expect(
      createLesson({ classId: 9999, subject: 'Sport', date: '2026-12-16', topic: 'x' }),
    ).rejects.toMatchObject({ status: 400 })
    await expect(updateLesson(999, updated)).rejects.toMatchObject({ status: 404 })

    expect(await deleteLesson(lesson.id)).toBeNull()
    await expect(deleteLesson(lesson.id)).rejects.toMatchObject({ status: 404 })
  })

  it('erfasst Anwesenheit per Upsert und lehnt Fremdschüler sowie ungültigen Status ab', async () => {
    const result = await setAttendance(2, { studentId: 8, status: 'krank', note: ' Grippe ' })
    expect(result).toMatchObject({ studentName: 'Anna Müller', status: 'krank', note: 'Grippe' })
    await setAttendance(2, { studentId: 8, status: 'anwesend' })
    const anna = (await getLesson(2)).attendance.find((a) => a.studentId === 8)
    expect([anna.status, anna.note]).toEqual(['anwesend', ''])

    await expect(setAttendance(2, { studentId: 1, status: 'krank' })).rejects.toMatchObject({
      status: 400,
    })
    await expect(setAttendance(2, { studentId: 8, status: 'tot' })).rejects.toMatchObject({
      status: 400,
    })
    await expect(setAttendance(999, { studentId: 8, status: 'krank' })).rejects.toMatchObject({
      status: 404,
    })
  })
})

describe('calendar (Mock)', () => {
  it('verlangt Anmeldung (401)', async () => {
    await expect(getCalendar()).rejects.toMatchObject({ status: 401 })
  })

  it('zeigt Lehrkräften Fehltage (pro Tag zusammengefasst) und Termine, filterbar', async () => {
    login(teacher)
    const all = await getCalendar()
    expect(all.events.filter((e) => e.type === 'absence')).toHaveLength(6)
    expect(all.events.filter((e) => e.type === 'appointment')).toHaveLength(7)

    const hans = all.events.find((e) => e.studentName === 'Hans Meyer' && e.type === 'absence')
    expect(hans).toMatchObject({ status: 'krank', date: '2026-12-11' })
    expect(hans.title).toContain('Std. 1, 2')

    const tenA = await getCalendar({ classId: await classId('10a') })
    expect(tenA.events.every((e) => e.className === '10a')).toBe(true)

    const range = await getCalendar({ from: '2027-01-01', to: '2027-01-31' })
    expect(range.events.every((e) => e.type === 'appointment')).toBe(true)

    const student2 = await getCalendar({ studentId: 2 })
    expect(student2.events.filter((e) => e.kind === 'Klassentermin')).toHaveLength(2)
    expect((await getCalendar({ studentId: 9999 })).events).toEqual([])
  })

  it('zeigt Schülern nur eigene Fehltage, eigene Elternsprechtage und Klassentermine', async () => {
    login(pupil)
    const { events } = await getCalendar({ studentId: 2, classId: 3 })
    expect(events).toHaveLength(4)
    expect(events.filter((e) => e.kind === 'Elternsprechtag').map((e) => e.studentName)).toEqual([
      'Hans Meyer',
    ])

    login({ ...pupil, email: 'unbekannt@schule.de' })
    expect((await getCalendar()).events).toEqual([])
  })

  it('legt Termine an, ändert und löscht sie', async () => {
    login(teacher)
    const id = await classId('10a')
    const meeting = {
      classId: id,
      studentId: 8,
      kind: 'Elternsprechtag',
      date: '2027-02-02',
      startTime: '15:00',
      endTime: '15:20',
      title: 'Gespräch Anna',
    }
    const created = await createAppointment(meeting)
    expect(created).toMatchObject({ studentName: 'Anna Müller', className: '10a', note: '' })

    const changed = await updateAppointment(created.id, {
      ...meeting,
      title: 'Verschoben',
      startTime: '16:00',
      endTime: '',
    })
    expect(changed).toMatchObject({ title: 'Verschoben', startTime: '16:00' })
    const feb = await getCalendar({ from: '2027-02-01', to: '2027-02-28' })
    expect(feb.events.map((e) => e.title)).toEqual(['Verschoben'])

    expect(await deleteAppointment(created.id)).toBeNull()
    await expect(deleteAppointment(created.id)).rejects.toMatchObject({ status: 404 })
    await expect(updateAppointment(created.id, meeting)).rejects.toMatchObject({ status: 404 })
  })

  it('validiert Art, Schülerbezug, Uhrzeiten und Klasse (400)', async () => {
    login(teacher)
    const base = {
      classId: await classId('10a'),
      kind: 'Klassentermin',
      date: '2027-03-03',
      title: 'Ausflug',
    }
    const bad = [
      { ...base, kind: 'Party' },
      { ...base, kind: 'Elternsprechtag' },
      { ...base, studentId: 2 },
      { ...base, title: ' ' },
      { ...base, date: 'morgen' },
      { ...base, startTime: '25:00' },
      { ...base, endTime: '10:00' },
      { ...base, startTime: '11:00', endTime: '10:00' },
      { ...base, classId: 9999 },
    ]
    for (const body of bad) {
      await expect(createAppointment(body)).rejects.toMatchObject({ status: 400 })
    }
    expect(await createAppointment(base)).toMatchObject({ studentId: null, startTime: '' })
  })
})
