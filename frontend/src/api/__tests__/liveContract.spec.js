import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'

function mockFetchOk(payload = {}, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status,
    headers: { get: () => (status === 204 ? null : 'application/json') },
    json: async () => payload,
  })
}

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
  vi.stubEnv('VITE_USE_MOCK', 'false')
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:3000/api/')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('Live API Contract (VITE_USE_MOCK=false)', () => {
  it('ruft alle 9 Endpoints exakt gemäß Contract mit Auth-Header und Encoding auf', async () => {
    const fetchMock = mockFetchOk({ token: 'jwt-1', user: { name: 'A' } })
    vi.stubGlobal('fetch', fetchMock)

    const { USE_MOCK } = await import('../client')
    const { login, register } = await import('../auth')
    const { setSession } = await import('../../stores/auth')
    const studentsApi = await import('../students')

    expect(USE_MOCK).toBe(false)

    // 1. POST /auth/register
    await register({
      name: ' Max ',
      email: ' max@schule.de ',
      subject: ' Mathe ',
      password: 'secret',
    })
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:3000/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'Max',
          email: 'max@schule.de',
          subject: 'Mathe',
          password: 'secret',
        }),
      }),
    )

    // 2. POST /auth/login
    await login({ email: ' max@schule.de ', password: 'secret' })
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:3000/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'max@schule.de', password: 'secret' }),
      }),
    )

    setSession({
      token: 'bearer-xyz',
      user: { name: 'Max', email: 'max@schule.de', subject: 'Mathe', role: 'Lehrer' },
    })

    // 3. GET /students (mit Pagination, 3 Filtern & leeren Werten ausgefiltert)
    await studentsApi.listStudents({
      page: 2,
      limit: 5,
      name: ' Anna ',
      class: '10a',
      status: '',
      extra: null,
    })
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:3000/api/students?page=2&limit=5&name=Anna&class=10a',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer bearer-xyz' }),
      }),
    )

    // 4. GET /students/:id (URL-encoded)
    await studentsApi.getStudent('42/test')
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:3000/api/students/42%2Ftest',
      expect.objectContaining({ method: 'GET' }),
    )

    // 5. POST /students
    const payload = {
      name: 'Lisa',
      class: '8a',
      birthdate: '2012-01-01',
      email: '',
      status: 'anwesend',
    }
    await studentsApi.createStudent(payload)
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:3000/api/students',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(payload),
        headers: expect.objectContaining({ Authorization: 'Bearer bearer-xyz' }),
      }),
    )

    // 6. PUT /students/:id
    await studentsApi.updateStudent(42, payload)
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:3000/api/students/42',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify(payload),
        headers: expect.objectContaining({ Authorization: 'Bearer bearer-xyz' }),
      }),
    )

    // 7. DELETE /students/:id
    await studentsApi.deleteStudent(42)
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:3000/api/students/42',
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.objectContaining({ Authorization: 'Bearer bearer-xyz' }),
      }),
    )

    // 8. POST /students/:id/entries
    const entry = { type: 'Bemerkung', date: '2026-12-18', note: 'Top Mitarbeit' }
    await studentsApi.addStudentEntry(42, entry)
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:3000/api/students/42/entries',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(entry),
        headers: expect.objectContaining({ Authorization: 'Bearer bearer-xyz' }),
      }),
    )

    // 9. GET /students/stats
    await studentsApi.getStudentStats()
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:3000/api/students/stats',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer bearer-xyz' }),
      }),
    )
  })

  it('ruft Klassen-, Klassenbuch- und Kalender-Endpoints gemäß Contract auf', async () => {
    const fetchMock = mockFetchOk({})
    vi.stubGlobal('fetch', fetchMock)
    const { setSession } = await import('../../stores/auth')
    const classes = await import('../classes')
    const lessons = await import('../lessons')
    const calendar = await import('../calendar')
    setSession({
      token: 'bearer-xyz',
      user: { name: 'Max', email: 'max@schule.de', subject: 'Mathe', role: 'Lehrer' },
    })
    const auth = { headers: expect.objectContaining({ Authorization: 'Bearer bearer-xyz' }) }
    const expectCall = (path, method, body) =>
      expect(fetchMock).toHaveBeenLastCalledWith(
        `http://localhost:3000/api${path}`,
        expect.objectContaining({
          method,
          ...auth,
          ...(body !== undefined && { body: JSON.stringify(body) }),
        }),
      )

    await classes.listClasses()
    expectCall('/classes', 'GET')
    await classes.createClass('7d')
    expectCall('/classes', 'POST', { name: '7d' })
    await classes.listClassStudents(3, { name: 'an', status: '' })
    expectCall('/classes/3/students?page=1&limit=100&name=an', 'GET')
    const student = { name: 'Lisa', birthdate: '2013-01-01' }
    await classes.addClassStudent(3, student)
    expectCall('/classes/3/students', 'POST', student)
    await classes.deleteClass(13)
    expectCall('/classes/13', 'DELETE')
    const { getApiHealth } = await import('../health')
    await getApiHealth()
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:3000/api/health',
      expect.objectContaining({ method: 'GET' }),
    )

    await lessons.listLessons({ classId: 10, date: '2026-12-11', subject: '' })
    expectCall('/lessons?classId=10&date=2026-12-11', 'GET')
    await lessons.getLesson(1)
    expectCall('/lessons/1', 'GET')
    const lesson = { classId: 10, subject: 'Physik', date: '2026-12-15', topic: 'Optik' }
    await lessons.createLesson(lesson)
    expectCall('/lessons', 'POST', lesson)
    await lessons.updateLesson(7, lesson)
    expectCall('/lessons/7', 'PUT', lesson)
    await lessons.setAttendance(7, { studentId: 8, status: 'krank' })
    expectCall('/lessons/7/attendance', 'PUT', { studentId: 8, status: 'krank' })
    await lessons.deleteLesson(7)
    expectCall('/lessons/7', 'DELETE')

    await calendar.getCalendar({ classId: 10, studentId: '', from: '2026-12-01', to: '2026-12-31' })
    expectCall('/calendar?classId=10&from=2026-12-01&to=2026-12-31', 'GET')
    const meeting = {
      classId: 10,
      studentId: 2,
      kind: 'Elternsprechtag',
      date: '2027-01-14',
      title: 'Gespräch',
    }
    await calendar.createAppointment(meeting)
    expectCall('/appointments', 'POST', meeting)
    await calendar.updateAppointment(4, meeting)
    expectCall('/appointments/4', 'PUT', meeting)
    await calendar.deleteAppointment(4)
    expectCall('/appointments/4', 'DELETE')
  })
})
