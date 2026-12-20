import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../stores/auth'
import { login, register } from '../auth'
import { getCalendar, createAppointment, deleteAppointment } from '../calendar'
import { addClassStudent, createClass, listClasses, listClassStudents } from '../classes'
import { getApiHealth } from '../health'
import { createLesson, getLesson, listLessons, setAttendance, updateLesson } from '../lessons'
import {
  addStudentEntry,
  createStudent,
  deleteStudent,
  getStudent,
  listStudents,
  updateStudent,
} from '../students'

let fetchMock

beforeEach(() => {
  localStorage.clear()
  fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: () => 'application/json' },
    json: async () => ({}),
  })
  vi.stubGlobal('fetch', fetchMock)
  setSession({ token: 'tok', user: { name: 'Max', role: 'Lehrer' } })
})

afterEach(() => vi.restoreAllMocks())

/** Prüft den letzten fetch-Aufruf (URL, Methode, Bearer-Token, optional Body). */
function expectCall(path, method, body, auth = true) {
  const [url, options] = fetchMock.mock.calls.at(-1)
  expect(url).toBe(`/api${path}`)
  expect(options.method).toBe(method)
  expect(options.headers.Authorization).toBe(auth ? 'Bearer tok' : undefined)
  expect(options.body).toBe(body === undefined ? undefined : JSON.stringify(body))
}

describe('API-Contract (Pfade, Methoden, Auth-Header)', () => {
  it('Auth: Login und Registrierung ohne Token', async () => {
    await register({ name: ' Max ', email: ' m@x.de ', subject: ' Mathe ', password: 'pw' })
    expectCall(
      '/auth/register',
      'POST',
      { name: 'Max', email: 'm@x.de', subject: 'Mathe', password: 'pw' },
      false,
    )
    await login({ email: ' m@x.de ', password: 'pw' })
    expectCall('/auth/login', 'POST', { email: 'm@x.de', password: 'pw' }, false)
  })

  it('Schüler: Liste mit Filtern, Detail, Anlegen, Ändern, Löschen, Eintrag', async () => {
    await listStudents({ page: 2, limit: 5, name: ' Anna ', class: '10a', status: '' })
    expectCall('/students?page=2&limit=5&class=10a&name=Anna', 'GET')
    await getStudent('42/x')
    expectCall('/students/42%2Fx', 'GET')
    const data = { name: 'Lisa', class: '8a', birthdate: '2012-01-01', status: 'anwesend' }
    await createStudent(data)
    expectCall('/students', 'POST', data)
    await updateStudent(42, data)
    expectCall('/students/42', 'PUT', data)
    await deleteStudent(42)
    expectCall('/students/42', 'DELETE')
    const entry = { type: 'Bemerkung', date: '2026-12-18', note: 'Top' }
    await addStudentEntry(42, entry)
    expectCall('/students/42/entries', 'POST', entry)
  })

  it('Klassen und Health', async () => {
    await listClasses()
    expectCall('/classes', 'GET')
    await createClass('7d')
    expectCall('/classes', 'POST', { name: '7d' })
    await listClassStudents(3, { name: 'an', status: '' })
    expectCall('/classes/3/students?page=1&limit=100&name=an', 'GET')
    const student = { name: 'Lisa', birthdate: '2013-01-01' }
    await addClassStudent(3, student)
    expectCall('/classes/3/students', 'POST', student)
    await getApiHealth()
    expectCall('/health', 'GET', undefined, false)
  })

  it('Klassenbuch: Stunden und Anwesenheit', async () => {
    await listLessons({ classId: 10, date: '2026-12-11' })
    expectCall('/lessons?classId=10&date=2026-12-11', 'GET')
    await getLesson(1)
    expectCall('/lessons/1', 'GET')
    const lesson = { classId: 10, subject: 'Physik', date: '2026-12-15', topic: 'Optik' }
    await createLesson(lesson)
    expectCall('/lessons', 'POST', lesson)
    await updateLesson(7, lesson)
    expectCall('/lessons/7', 'PUT', lesson)
    await setAttendance(7, { studentId: 8, status: 'krank' })
    expectCall('/lessons/7/attendance', 'PUT', { studentId: 8, status: 'krank' })
  })

  it('Kalender: Abruf, Termin anlegen und löschen', async () => {
    await getCalendar({ classId: 10, studentId: '', from: '2026-12-01', to: '2026-12-31' })
    expectCall('/calendar?classId=10&from=2026-12-01&to=2026-12-31', 'GET')
    const meeting = { classId: 10, studentId: 2, date: '2027-01-14', title: 'Gespräch' }
    await createAppointment(meeting)
    expectCall('/appointments', 'POST', meeting)
    await deleteAppointment(4)
    expectCall('/appointments/4', 'DELETE')
  })
})
