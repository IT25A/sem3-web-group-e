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
})
