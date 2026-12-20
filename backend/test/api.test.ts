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

// Standardmäßig als angemeldete Lehrkraft; `token: ''` ruft ohne Anmeldung auf.
async function api(path: string, { method = 'GET', body, token = teacher }: { method?: string; body?: unknown; token?: string } = {}) {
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
before(async () => {
  await once(server, 'listening')
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  teacher = await login()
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
    assert.deepEqual(created.body.user, { name: 'Anna', email: 'anna@x.de', subject: 'Physik' })
    assert.equal((await api('/api/auth/register', { method: 'POST', body: user })).status, 409)
    assert.equal((await api('/api/auth/register', { method: 'POST', body: { name: 'X' } })).status, 400)
    assert.equal(
      (await api('/api/auth/register', { method: 'POST', body: { ...user, email: 'ungueltig' } })).status,
      400,
    )
    assert.equal(
      (await api('/api/auth/register', { method: 'POST', body: { ...user, email: 'num@x.de', password: 123 } }))
        .status,
      400,
    )

    assert.equal((await login('anna@x.de', 'pw')).length > 10, true)
    const wrong = await api('/api/auth/login', { method: 'POST', body: { email: 'anna@x.de', password: 'falsch' } })
    assert.equal(wrong.status, 401)
    assert.ok(wrong.body.error.message)
    assert.equal((await api('/api/auth/login', { method: 'POST', body: { email: 'anna@x.de', password: 123 } })).status, 401)
  })

  it('speichert nur einen Hash des Passworts', () => {
    const row = db.prepare("SELECT password_hash FROM users WHERE email = 'lehrer@schule.de'").get() as { password_hash: string }
    assert.ok(!row.password_hash.includes('schulkompass123'))
  })

  it('verlangt für Schul-Daten ein gültiges Token (401)', async () => {
    for (const [method, path] of [['GET', '/api/students'], ['GET', '/api/classes'], ['GET', '/api/lessons'], ['GET', '/api/calendar'], ['DELETE', '/api/students/1']]) {
      assert.equal((await api(path, { method, token: '' })).status, 401, `${method} ${path}`)
    }
    assert.equal((await api('/api/students/1', { method: 'DELETE', token: 'kaputt' })).status, 401)
  })
})

describe('Schüler', () => {
  it('paginiert und filtert nach Klasse, Name und Status', async () => {
    const page = await api('/api/students?page=2&limit=5')
    assert.deepEqual([page.body.total, page.body.totalPages, page.body.items.length], [19, 4, 5])
    assert.equal((await api('/api/students?class=10a')).body.total, 4)
    assert.equal((await api('/api/students?class=10A')).body.total, 4)
    assert.equal((await api('/api/students?name=%C3%96ZLEM')).body.items[0].name, 'Özlem Kaya')
    assert.equal((await api('/api/students?class=10b&status=krank&name=müller')).body.total, 1)
    assert.equal((await api('/api/students?class=13z')).body.total, 0)
  })

  it('liefert das Detail mit den Fehltagen aus dem Klassenbuch', async () => {
    const detail = (await api('/api/students/19')).body
    assert.equal(detail.name, 'Hans Meyer')
    assert.equal(detail.absences.length, 2)
    assert.equal((await api('/api/students/999')).status, 404)
  })

  it('legt an, ändert und löscht', async () => {
    const lisa = { name: 'Lisa Neu', class: '8A', birthdate: '2012-01-01' }
    const created = await api('/api/students', { method: 'POST', token: teacher, body: lisa })
    assert.equal(created.status, 201)
    assert.equal(created.body.class, '8a')
    assert.equal(created.body.status, 'anwesend')
    const id = created.body.id

    const changed = await api(`/api/students/${id}`, { method: 'PUT', token: teacher, body: { ...lisa, class: '9b', status: 'krank' } })
    assert.deepEqual([changed.body.class, changed.body.status], ['9b', 'krank'])

    assert.equal((await api(`/api/students/${id}`, { method: 'DELETE', token: teacher })).status, 204)
    assert.equal((await api(`/api/students/${id}`)).status, 404)
    assert.equal((await api(`/api/students/${id}`, { method: 'DELETE' })).status, 404)
  })

  it('lehnt unvollständige Daten und unbekannte Klassen ab (400)', async () => {
    const post = (body: object) => api('/api/students', { method: 'POST', token: teacher, body })
    assert.equal((await post({ name: '', class: '8a', birthdate: '2012-01-01' })).status, 400)
    assert.equal((await post({ name: 'Lisa', class: '13z', birthdate: '2012-01-01' })).status, 400)
    assert.equal((await post({ name: 'Lisa', class: '8a', birthdate: '2012-01-01', status: 'tot' })).status, 400)
    assert.equal((await post({ name: 'Lisa', class: '8a', birthdate: '2026-02-30' })).status, 400)
    assert.equal((await post({ name: 'Lisa', class: '8a', birthdate: 'kein-datum' })).status, 400)
    assert.equal((await post({ name: 'Lisa', class: '8a', birthdate: '2012-01-01', email: 'kaputt' })).status, 400)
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
    assert.deepEqual((await api('/api/lessons?classId=abc')).body, [])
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
    assert.equal((await api('/api/lessons', { method: 'POST', token: teacher, body: { classId: 10, subject: 'X', date: '2026-02-30', topic: 'Y' } })).status, 400)
    assert.equal((await api('/api/lessons', { method: 'POST', token: teacher, body: { classId: 10, subject: 'X', date: '2026-12-15', period: 0, topic: 'Y' } })).status, 400)
    assert.equal((await api('/api/lessons', { method: 'POST', token: teacher, body: { classId: 10, subject: 'X', date: '2026-12-15', period: 11, topic: 'Y' } })).status, 400)
    assert.equal((await api('/api/lessons', { method: 'POST', token: teacher, body: { classId: 10, subject: 'X', date: '2026-12-15', period: 1.5, topic: 'Y' } })).status, 400)

    const remove = (token?: string) => api(`/api/lessons/${id}`, { method: 'DELETE', token })
    assert.equal((await remove('')).status, 401)
    assert.equal((await remove()).status, 204)
    assert.equal((await api(`/api/lessons/${id}`)).status, 404)
    assert.equal((await remove()).status, 404)
  })
})

describe('Kalender', () => {
  it('liefert Fehltage und Termine, filtert und verwaltet Termine', async () => {
    type Event = { type: string; kind: string; studentId: number | null }
    const events = async (query = '') => (await api(`/api/calendar${query}`)).body.events as Event[]
    const all = await events()
    assert.deepEqual([all.filter((e) => e.type === 'absence').length, all.filter((e) => e.type === 'appointment').length], [6, 7])
    assert.equal((await events('?classId=10')).length, 7)
    assert.deepEqual(await events('?classId=abc'), [])
    assert.deepEqual(await events('?studentId=abc'), [])
    assert.deepEqual(await events('?classId=1&studentId=2'), [])
    assert.ok((await events('?studentId=2')).every((e) => e.studentId === 2 || e.studentId === null))

    const post = (body: object) => api('/api/appointments', { method: 'POST', body })
    const meeting = await post({ classId: 10, studentId: 8, date: '2027-02-02', title: 'Gespräch' })
    assert.equal(meeting.status, 201)
    assert.equal((await post({ classId: 10, studentId: 1, date: '2027-02-02', title: 'X' })).status, 400)
    assert.equal((await post({ classId: 10, date: '2027-02-30', title: 'X' })).status, 400)
    assert.equal((await post({ classId: 10, date: '2027-02-02', startTime: '25:00', title: 'X' })).status, 400)
    assert.equal((await post({ classId: 10, date: '2027-02-02', endTime: '16:00', title: 'X' })).status, 400)
    assert.equal((await post({ classId: 10, date: '2027-02-02', startTime: '16:30', endTime: '16:00', title: 'X' })).status, 400)
    assert.equal((await events('?from=2027-02-01&to=2027-02-28'))[0]?.kind, 'Elternsprechtag')
    assert.equal((await api(`/api/appointments/${meeting.body.id}`, { method: 'DELETE' })).status, 204)
    assert.equal((await api(`/api/appointments/${meeting.body.id}`, { method: 'DELETE' })).status, 404)
  })
})

describe('Allgemein', () => {
  it('health, Sicherheits-Header, JSON-404, kaputtes JSON und Frontend-Fallback', async () => {
    const health = await api('/api/health')
    assert.deepEqual(health.body, { status: 'ok' })
    assert.equal(health.headers.get('x-powered-by'), null)
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff')
    const missing = await api('/api/gibt-es-nicht')
    assert.deepEqual([missing.status, typeof missing.body.error.message], [404, 'string'])
    assert.equal((await api('/api/auth/login', { method: 'POST', body: '{kaputt', token: undefined })).status, 400)
    const spa = await api('/students/3')
    assert.deepEqual([spa.status, spa.body], [200, '<title>SchulKompass</title>'])
  })
})
