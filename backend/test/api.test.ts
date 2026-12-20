import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { createApp } from '../src/app.ts'
import { openDb } from '../src/db.ts'
import { seedIfEmpty } from '../src/seed.ts'

// Echte App + echte (In-Memory-)SQLite-Datenbank mit Demo-Daten, aufgerufen über HTTP.
const dir = mkdtempSync(join(tmpdir(), 'sk-'))
writeFileSync(join(dir, 'index.html'), '<title>SchulKompass</title>')
const db = openDb()
seedIfEmpty(db)
const server = createApp(db, dir).listen(0)
let base = ''

async function api(path: string, { method = 'GET', body, token }: { method?: string; body?: unknown; token?: string } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: typeof body === 'string' ? body : body ? JSON.stringify(body) : undefined,
  })
  const raw = await res.text()
  return { status: res.status, body: raw && res.headers.get('content-type')?.includes('json') ? JSON.parse(raw) : raw, headers: res.headers }
}
const login = async (email = 'lehrer@schule.de', password = 'schulkompass123') =>
  (await api('/api/auth/login', { method: 'POST', body: { email, password } })).body.token as string

let teacher = ''
let pupil = ''
before(async () => {
  await once(server, 'listening')
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  teacher = await login()
  pupil = await login('schueler@schule.de', 'schulkompass')
})
after(() => {
  server.close()
  db.close()
  rmSync(dir, { recursive: true })
})

describe('Auth', () => {
  it('registriert (201), meldet an und weist falsche Daten ab', async () => {
    const user = { name: 'Anna', email: 'anna@x.de', subject: 'Physik', password: 'pw' }
    const created = await api('/api/auth/register', { method: 'POST', body: user })
    assert.equal(created.status, 201)
    assert.equal(created.body.user.role, 'Lehrer')
    assert.equal((await api('/api/auth/register', { method: 'POST', body: user })).status, 409)
    assert.equal((await api('/api/auth/register', { method: 'POST', body: { name: 'X' } })).status, 400)

    assert.equal((await login('anna@x.de', 'pw')).length > 10, true)
    const wrong = await api('/api/auth/login', { method: 'POST', body: { email: 'anna@x.de', password: 'falsch' } })
    assert.equal(wrong.status, 401)
    assert.ok(wrong.body.error.message)
  })

  it('speichert nur einen Hash und liefert Schülerkonten die Klasse', async () => {
    const row = db.prepare("SELECT password_hash FROM users WHERE email = 'lehrer@schule.de'").get() as { password_hash: string }
    assert.ok(!row.password_hash.includes('schulkompass123'))
    const res = await api('/api/auth/login', { method: 'POST', body: { email: 'schueler@schule.de', password: 'schulkompass' } })
    assert.equal(res.body.user.class, '10a')
  })

  it('verlangt für Schreibzugriffe ein Token (401)', async () => {
    assert.equal((await api('/api/students/1', { method: 'DELETE' })).status, 401)
    assert.equal((await api('/api/students/1', { method: 'DELETE', token: 'kaputt' })).status, 401)
  })
})

describe('Schüler', () => {
  it('paginiert und filtert nach Klasse, Name und Status', async () => {
    const page = await api('/api/students?page=2&limit=5')
    assert.deepEqual([page.body.total, page.body.totalPages, page.body.items.length], [19, 4, 5])
    assert.equal((await api('/api/students?class=10a')).body.total, 4)
    assert.equal((await api('/api/students?name=%C3%96ZLEM')).body.items[0].name, 'Özlem Kaya')
    assert.equal((await api('/api/students?class=10b&status=krank&name=müller')).body.total, 1)
    assert.equal((await api('/api/students?class=13z')).body.total, 0)
  })

  it('liefert Statistik und Detail mit Einträgen und Fehltagen', async () => {
    const stats = (await api('/api/students/stats')).body
    assert.deepEqual([stats.total, stats.notPresent, stats.perClass['10a']], [19, 7, 4])
    assert.deepEqual(stats.latest.map((s: { id: number }) => s.id), [19, 18, 17, 16, 15])

    const detail = (await api('/api/students/19')).body
    assert.equal(detail.name, 'Hans Meyer')
    assert.equal(detail.absences.length, 2)
    assert.equal((await api('/api/students/1')).body.entries.length, 2)
    assert.equal((await api('/api/students/999')).status, 404)
  })

  it('legt an, ändert, ergänzt Einträge und löscht', async () => {
    const lisa = { name: 'Lisa Neu', class: '8a', birthdate: '2012-01-01' }
    const created = await api('/api/students', { method: 'POST', token: teacher, body: lisa })
    assert.equal(created.status, 201)
    assert.equal(created.body.status, 'anwesend')
    const id = created.body.id

    const changed = await api(`/api/students/${id}`, { method: 'PUT', token: teacher, body: { ...lisa, class: '9b', status: 'krank' } })
    assert.deepEqual([changed.body.class, changed.body.status], ['9b', 'krank'])

    const entry = await api(`/api/students/${id}/entries`, { method: 'POST', token: teacher, body: { type: 'Note', date: '2026-12-18', note: '1' } })
    assert.equal(entry.status, 201)
    assert.equal((await api(`/api/students/${id}`)).body.entries.length, 1)

    assert.equal((await api(`/api/students/${id}`, { method: 'DELETE', token: teacher })).status, 204)
    assert.equal((await api(`/api/students/${id}`)).status, 404)
  })

  it('lehnt unvollständige Daten und unbekannte Klassen ab (400)', async () => {
    const post = (body: object) => api('/api/students', { method: 'POST', token: teacher, body })
    assert.equal((await post({ name: '', class: '8a', birthdate: '2012-01-01' })).status, 400)
    assert.equal((await post({ name: 'Lisa', class: '13z', birthdate: '2012-01-01' })).status, 400)
    assert.equal((await post({ name: 'Lisa', class: '8a', birthdate: '2012-01-01', status: 'tot' })).status, 400)
    assert.equal((await api('/api/students/1/entries', { method: 'POST', token: teacher, body: { type: 'Lob' } })).status, 400)
  })
})

describe('Klassen', () => {
  it('listet, legt an (409 bei Duplikat) und verwaltet Schüler einer Klasse', async () => {
    const classes = (await api('/api/classes')).body
    assert.deepEqual([classes.length, classes[0].name, classes.at(-1).name], [12, '7a', '10c'])
    const created = await api('/api/classes', { method: 'POST', token: teacher, body: { name: '7D' } })
    assert.deepEqual([created.status, created.body.name], [201, '7d'])
    assert.equal((await api('/api/classes', { method: 'POST', token: teacher, body: { name: '7d' } })).status, 409)

    assert.equal((await api('/api/classes/10/students')).body.total, 4)
    const added = await api('/api/classes/1/students', { method: 'POST', token: teacher, body: { name: 'Neu Hinzu', birthdate: '2013-09-09' } })
    assert.deepEqual([added.status, added.body.class], [201, '7a'])
    assert.equal((await api('/api/classes/999/students')).status, 404)
  })
})

describe('Klassenbuch', () => {
  it('filtert Stunden und zeigt Anwesenheit aller Schüler', async () => {
    const day = (await api('/api/lessons?classId=10&date=2026-12-11')).body
    assert.deepEqual(day.map((l: { subject: string }) => l.subject), ['Mathematik', 'Deutsch'])
    const lesson = (await api('/api/lessons/1')).body
    assert.equal(lesson.attendance.length, 4)
    assert.equal(lesson.attendance.find((a: { studentId: number }) => a.studentId === 19).status, 'krank')
    assert.equal((await api('/api/lessons/999')).status, 404)
  })

  it('erstellt, bearbeitet und erfasst Anwesenheit (Upsert)', async () => {
    const made = await api('/api/lessons', { method: 'POST', token: teacher, body: { classId: 10, subject: 'Physik', date: '2026-12-15', topic: 'Optik' } })
    assert.deepEqual([made.status, made.body.period, made.body.teacher], [201, 1, 'Max Mustermann'])
    const id = made.body.id
    const edited = await api(`/api/lessons/${id}`, { method: 'PUT', token: teacher, body: { subject: 'Physik', date: '2026-12-15', topic: 'Linsen', homework: 'AB' } })
    assert.deepEqual([edited.body.topic, edited.body.homework], ['Linsen', 'AB'])

    const att = (body: object) => api(`/api/lessons/${id}/attendance`, { method: 'PUT', token: teacher, body })
    assert.equal((await att({ studentId: 8, status: 'krank', note: 'Grippe' })).status, 200)
    await att({ studentId: 8, status: 'anwesend' })
    const anna = (await api(`/api/lessons/${id}`)).body.attendance.find((a: { studentId: number }) => a.studentId === 8)
    assert.deepEqual([anna.status, anna.note], ['anwesend', ''])
    assert.equal((await att({ studentId: 1, status: 'krank' })).status, 400)
    assert.equal((await att({ studentId: 8, status: 'tot' })).status, 400)
    assert.equal((await api('/api/lessons', { method: 'POST', token: teacher, body: { classId: 10, subject: 'X' } })).status, 400)
  })
})

describe('Kalender', () => {
  type Event = { type: string; kind: string; studentId: number | null; className: string; status: string | null }
  const events = async (query = '', token = teacher) => (await api(`/api/calendar${query}`, { token })).body.events as Event[]

  it('verlangt Login und zeigt Lehrern Fehltage (pro Tag zusammengefasst) und Termine', async () => {
    assert.equal((await api('/api/calendar')).status, 401)
    const all = await events()
    assert.equal(all.filter((e) => e.type === 'absence').length, 6)
    assert.equal(all.filter((e) => e.type === 'appointment').length, 7)
    const hans = all.find((e) => e.studentId === 19 && e.type === 'absence') as Event & { title: string }
    assert.deepEqual([hans.status, hans.title.includes('Std. 1, 2')], ['krank', true])
  })

  it('filtert nach Klasse, Schüler und Zeitraum', async () => {
    const tenA = await events('?classId=10')
    assert.equal(tenA.length, 7)
    assert.ok(tenA.every((e) => e.className === '10a'))
    const emilia = await events('?studentId=2')
    assert.equal(emilia.filter((e) => e.kind === 'Klassentermin').length, 2)
    assert.ok(emilia.every((e) => e.studentId === 2 || e.studentId === null))
    assert.equal((await events('?from=2027-01-01&to=2027-01-31')).length, 6)
    assert.deepEqual(await events('?studentId=999'), [])
  })

  it('zeigt Schülern nur Eigenes (Fremdfilter werden ignoriert)', async () => {
    for (const query of ['', '?studentId=2&classId=3']) {
      const own = await events(query, pupil)
      assert.equal(own.length, 4)
      assert.ok(own.every((e) => e.studentId === 19 || e.studentId === null))
    }
  })

  it('legt Termine an (Elternsprechtag/Klassentermin) und löscht sie', async () => {
    const post = (body: object) => api('/api/appointments', { method: 'POST', token: teacher, body })
    const meeting = await post({ classId: 10, studentId: 8, date: '2027-02-02', startTime: '15:00', title: 'Gespräch' })
    const classDay = await post({ classId: 3, date: '2027-02-03', title: 'Ausflug' })
    assert.deepEqual([meeting.status, classDay.status], [201, 201])
    const feb = await events('?from=2027-02-01&to=2027-02-28')
    assert.deepEqual(feb.map((e) => e.kind), ['Elternsprechtag', 'Klassentermin'])

    assert.equal((await post({ classId: 10, studentId: 1, date: '2027-02-02', title: 'X' })).status, 400)
    assert.equal((await post({ classId: 10, date: '2027-02-02' })).status, 400)
    assert.equal((await api(`/api/appointments/${meeting.body.id}`, { method: 'DELETE', token: teacher })).status, 204)
    assert.equal((await api(`/api/appointments/${meeting.body.id}`, { method: 'DELETE', token: teacher })).status, 404)
  })
})

describe('Allgemein', () => {
  it('health, JSON-404, kaputtes JSON und Frontend-Fallback', async () => {
    assert.deepEqual((await api('/api/health')).body, { status: 'ok' })
    const missing = await api('/api/gibt-es-nicht')
    assert.deepEqual([missing.status, typeof missing.body.error.message], [404, 'string'])
    assert.equal((await api('/api/auth/login', { method: 'POST', body: '{kaputt', token: undefined })).status, 400)
    const spa = await api('/students/3')
    assert.deepEqual([spa.status, spa.body], [200, '<title>SchulKompass</title>'])
  })
})
