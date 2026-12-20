import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { hashPassword, verifyPassword } from '../src/auth.ts'
import { openDb } from '../src/db.ts'
import { seedIfEmpty } from '../src/seed.ts'
import {
  isIsoDate,
  parseAttendance,
  parseClass,
  parsePagination,
  parseStudent,
  todayIso,
} from '../src/validation.ts'
import { startApi, type TestApi } from './helpers.ts'

describe('Validierung (Unit)', () => {
  it('isIsoDate akzeptiert nur existierende Kalendertage', () => {
    assert.equal(isIsoDate('2026-12-20'), true)
    assert.equal(isIsoDate('2024-02-29'), true)
    assert.equal(isIsoDate('2026-02-29'), false)
    assert.equal(isIsoDate('2026-13-01'), false)
    assert.equal(isIsoDate('20.12.2026'), false)
    assert.equal(isIsoDate(20261220), false)
  })

  it('todayIso formatiert lokal mit führenden Nullen', () => {
    assert.equal(todayIso(new Date(2026, 0, 5)), '2026-01-05')
  })

  it('parseStudent trimmt, setzt Standardstatus und sammelt alle Fehler', () => {
    const ok = parseStudent({ name: '  Max  ', class: '7a', birthdate: '2013-01-01' })
    assert.deepEqual(ok, { name: 'Max', class: '7a', birthdate: '2013-01-01', email: '', status: 'anwesend' })
    assert.throws(() => parseStudent(null), (err: { details: string[] }) => err.details.length === 3)
  })

  it('parseClass normalisiert und prüft das Format', () => {
    assert.deepEqual(parseClass({ name: ' 10C ' }), { name: '10c' })
    assert.throws(() => parseClass({ name: 'abc' }))
    assert.throws(() => parseClass(undefined))
  })

  it('parseAttendance verlangt gültige ID und Status', () => {
    assert.deepEqual(parseAttendance({ studentId: '3', status: 'krank', note: ' x ' }), {
      studentId: 3,
      status: 'krank',
      note: 'x',
    })
    assert.throws(() => parseAttendance({ studentId: 0, status: 'weg' }))
  })

  it('parsePagination liefert Standardwerte und begrenzt limit auf 100', () => {
    assert.deepEqual(parsePagination({}), { page: 1, limit: 10 })
    assert.deepEqual(parsePagination({}, 100), { page: 1, limit: 100 })
    assert.throws(() => parsePagination({ limit: '101' }))
    assert.throws(() => parsePagination({ page: '1.5' }))
  })
})

describe('Passwort-Hashing (Unit)', () => {
  it('verifiziert korrekte und verwirft falsche Passwörter; Salts unterscheiden sich', async () => {
    const [a, b] = await Promise.all([hashPassword('geheim'), hashPassword('geheim')])
    assert.notEqual(a, b)
    assert.equal(await verifyPassword('geheim', a), true)
    assert.equal(await verifyPassword('falsch', a), false)
  })
})

describe('Seed', () => {
  it('befüllt nur leere Datenbanken und überschreibt nie vorhandene Daten', () => {
    const db = openDb(':memory:')
    assert.equal(seedIfEmpty(db), true)
    assert.equal(seedIfEmpty(db), false)
    const { n } = db.prepare('SELECT COUNT(*) AS n FROM students').get() as { n: number }
    assert.equal(n, 19)
    db.close()
  })
})

describe('App-weites Verhalten', () => {
  let api: TestApi
  beforeEach(async () => {
    api = await startApi()
  })
  afterEach(() => api.close())

  it('GET /api/health antwortet mit ok', async () => {
    const res = await api.call('/health')
    assert.deepEqual([res.status, res.body], [200, { status: 'ok' }])
  })

  it('unbekannte Endpoints liefern 404 im Fehlerformat', async () => {
    const res = await api.call('/gibt-es-nicht')
    assert.equal(res.status, 404)
    assert.deepEqual(Object.keys(res.body.error).sort(), ['code', 'details', 'message'])
  })

  it('kaputtes JSON liefert 400 INVALID_JSON statt 500', async () => {
    const res = await api.call('/auth/login', { method: 'POST', body: '{kaputt' })
    assert.equal(res.status, 400)
    assert.equal(res.body.error.code, 'INVALID_JSON')
  })

  it('erlaubt CORS für den Vite-Dev-Server und sperrt fremde Origins', async () => {
    const allowed = await fetch(`${api.baseUrl}/health`, { headers: { Origin: 'http://localhost:5173' } })
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5173')
    const blocked = await fetch(`${api.baseUrl}/health`, { headers: { Origin: 'http://evil.example' } })
    assert.equal(blocked.headers.get('access-control-allow-origin'), null)
  })
})
