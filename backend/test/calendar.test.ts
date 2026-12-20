import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'
import Database from 'better-sqlite3'
import { openDb } from '../src/db.ts'
import { parseAppointment, parseRange } from '../src/validation.ts'
import { startApi, type TestApi } from './helpers.ts'

let api: TestApi
let token: string
beforeEach(async () => {
  api = await startApi()
  token = await api.login()
})
afterEach(() => api.close())

const TEN_A = 10
const SEVEN_C = 3
const meeting = {
  classId: TEN_A,
  studentId: 8,
  kind: 'Elternsprechtag',
  date: '2027-02-02',
  startTime: '15:00',
  endTime: '15:20',
  title: 'Gespräch Anna',
  note: 'Mündliche Note',
}

type Ev = { type: string; kind: string; studentId: number | null; date: string; status: string | null; title: string }
const ids = (events: Ev[]) => events.map((e) => e.studentId)

describe('GET /api/calendar (Lehrkraft)', () => {
  it('verlangt Anmeldung (401)', async () => {
    assert.equal((await api.call('/calendar')).status, 401)
  })

  it('liefert Fehltage und Termine aller Klassen, chronologisch', async () => {
    const res = await api.call('/calendar', { token })
    assert.equal(res.status, 200)
    const events: Ev[] = res.body.events
    assert.equal(events.filter((e) => e.type === 'absence').length, 6)
    assert.equal(events.filter((e) => e.type === 'appointment').length, 7)
    const dates = events.map((e) => e.date)
    assert.deepEqual(dates, [...dates].sort())
  })

  it('fasst mehrere Fehlstunden eines Tages zu einem Eintrag zusammen', async () => {
    const res = await api.call(`/calendar?studentId=19&from=2026-12-11&to=2026-12-11`, { token })
    const absences: (Ev & { note: string })[] = res.body.events.filter((e: Ev) => e.type === 'absence')
    assert.equal(absences.length, 1)
    assert.equal(absences[0]!.status, 'krank')
    assert.match(absences[0]!.title, /Std\. 1, 2/)
    assert.equal(absences[0]!.note, 'Grippe')
  })

  it('filtert nach Klasse und Zeitraum', async () => {
    const tenA = await api.call(`/calendar?classId=${TEN_A}`, { token })
    assert.equal(tenA.body.events.length, 7)
    assert.ok(tenA.body.events.every((e: { className: string }) => e.className === '10a'))

    const range = await api.call('/calendar?from=2027-01-01&to=2027-01-31', { token })
    assert.equal(range.body.events.length, 6)
    assert.ok(range.body.events.every((e: Ev) => e.type === 'appointment'))
    assert.deepEqual([range.body.from, range.body.to], ['2027-01-01', '2027-01-31'])
  })

  it('zeigt bei einem Schüler-Filter dessen Daten plus die Klassentermine seiner Klasse', async () => {
    const res = await api.call(`/calendar?studentId=2`, { token })
    const events: Ev[] = res.body.events
    assert.equal(events.filter((e) => e.kind === 'Klassentermin').length, 2)
    assert.ok(events.every((e) => e.studentId === 2 || e.studentId === null))
    assert.equal(events.filter((e) => e.kind === 'Elternsprechtag').length, 1)
    assert.deepEqual((await api.call(`/calendar?studentId=999`, { token })).body.events, [])
  })

  it('übernimmt manuelle Fehlzeit-Einträge, aber ohne Doppelung bei Klassenbuch-Fehlzeiten', async () => {
    await api.call('/students/3/entries', {
      method: 'POST',
      token,
      body: { type: 'Fehlzeit', date: '2026-12-16', note: 'Zahnarzt' },
    })
    await api.call('/students/2/entries', {
      method: 'POST',
      token,
      body: { type: 'Fehlzeit', date: '2026-12-11', note: 'doppelt' },
    })
    const res = await api.call('/calendar?from=2026-12-01&to=2026-12-31', { token })
    const manual = res.body.events.find((e: Ev) => e.studentId === 3)
    assert.deepEqual([manual.status, manual.note], [null, 'Zahnarzt'])
    const emilia = res.body.events.filter((e: Ev) => e.studentId === 2 && e.date === '2026-12-11')
    assert.equal(emilia.length, 1)
    assert.equal(emilia[0].status, 'entschuldigt')
  })

  it('erlaubt dem Sekretariat Lesezugriff auf alles', async () => {
    const secretary = await api.login('sekretariat@schule.de', 'schulkompass321')
    assert.equal((await api.call('/calendar', { token: secretary })).body.events.length, 13)
  })

  it('weist ungültige Parameter mit 400 ab', async () => {
    for (const query of ['classId=abc', 'studentId=-1', 'from=morgen', 'from=2027-02-01&to=2027-01-01']) {
      const res = await api.call(`/calendar?${query}`, { token })
      assert.equal(res.status, 400, query)
    }
  })
})

describe('GET /api/calendar (Schüler)', () => {
  let studentToken: string
  beforeEach(async () => {
    studentToken = await api.login('schueler@schule.de', 'schulkompass')
  })

  it('zeigt nur eigene Fehltage, eigene Elternsprechtage und die Klassentermine der eigenen Klasse', async () => {
    const res = await api.call('/calendar', { token: studentToken })
    const events: Ev[] = res.body.events
    assert.equal(events.length, 4)
    assert.deepEqual(
      events.filter((e) => e.kind === 'Elternsprechtag').map((e) => e.title),
      ['Elternsprechtag Hans Meyer'],
    )
    assert.equal(events.filter((e) => e.kind === 'Klassentermin').length, 2)
    assert.deepEqual([...new Set(ids(events.filter((e) => e.studentId !== null)))], [19])
  })

  it('ignoriert fremde classId/studentId-Filter', async () => {
    const res = await api.call('/calendar?studentId=2&classId=3', { token: studentToken })
    assert.equal(res.body.events.length, 4)
  })

  it('liefert eine leere Liste für Schülerkonten ohne Schülerdatensatz', async () => {
    api.db.prepare('UPDATE users SET student_id = NULL WHERE email = ?').run('schueler@schule.de')
    const res = await api.call('/calendar', { token: studentToken })
    assert.deepEqual(res.body.events, [])
  })
})

describe('POST /api/appointments', () => {
  it('legt einen Elternsprechtag an (201) und er erscheint im Kalender', async () => {
    const res = await api.call('/appointments', { method: 'POST', token, body: meeting })
    assert.equal(res.status, 201)
    assert.equal(res.body.studentName, 'Anna Müller')
    assert.equal(res.body.teacher, 'Max Mustermann')
    assert.equal(res.headers.get('location'), `/api/appointments/${res.body.id}`)
    const cal = await api.call('/calendar?from=2027-02-01&to=2027-02-28', { token })
    assert.equal(cal.body.events.length, 1)
    assert.equal(cal.body.events[0].appointmentId, res.body.id)
  })

  it('legt einen Klassentermin ohne Uhrzeit an', async () => {
    const res = await api.call('/appointments', {
      method: 'POST',
      token,
      body: { classId: SEVEN_C, kind: 'Klassentermin', date: '2027-03-03', title: 'Ausflug' },
    })
    assert.equal(res.status, 201)
    assert.deepEqual([res.body.studentId, res.body.startTime, res.body.endTime], [null, '', ''])
  })

  it('verlangt Anmeldung als Lehrkraft (401/403)', async () => {
    assert.equal((await api.call('/appointments', { method: 'POST', body: meeting })).status, 401)
    for (const [email, password] of [
      ['sekretariat@schule.de', 'schulkompass321'],
      ['schueler@schule.de', 'schulkompass'],
    ] as const) {
      const other = await api.login(email, password)
      const res = await api.call('/appointments', { method: 'POST', token: other, body: meeting })
      assert.equal(res.status, 403, email)
    }
  })

  it('validiert Art, Schülerbezug, Uhrzeiten und Datum (400)', async () => {
    const cases: Record<string, object> = {
      'Elternsprechtag ohne Schüler': { ...meeting, studentId: undefined },
      'Klassentermin mit Schüler': { ...meeting, kind: 'Klassentermin' },
      'unbekannte Art': { ...meeting, kind: 'Party' },
      'Ende vor Beginn': { ...meeting, startTime: '16:00', endTime: '15:00' },
      'Ende ohne Beginn': { ...meeting, startTime: '', endTime: '15:00' },
      'ungültige Uhrzeit': { ...meeting, startTime: '25:99' },
      'ungültiges Datum': { ...meeting, date: '2027-02-30' },
      'Titel fehlt': { ...meeting, title: ' ' },
      'Klasse fehlt': { ...meeting, classId: undefined },
      'unbekannte Klasse': { ...meeting, classId: 999 },
      'Schüler aus anderer Klasse': { ...meeting, studentId: 1 },
    }
    for (const [name, body] of Object.entries(cases)) {
      const res = await api.call('/appointments', { method: 'POST', token, body })
      assert.equal(res.status, 400, name)
      assert.equal(res.body.error.code, 'VALIDATION_ERROR', name)
    }
  })
})

describe('PUT/DELETE /api/appointments/:id', () => {
  it('ändert einen Termin (200), die Klasse bleibt unveränderlich', async () => {
    const created = await api.call('/appointments', { method: 'POST', token, body: meeting })
    const url = `/appointments/${created.body.id}`
    const ok = await api.call(url, {
      method: 'PUT',
      token,
      body: { ...meeting, startTime: '15:30', endTime: '15:50', title: 'Verschoben' },
    })
    assert.equal(ok.status, 200)
    assert.deepEqual([ok.body.title, ok.body.startTime], ['Verschoben', '15:30'])
    assert.equal((await api.call(url, { method: 'PUT', token, body: { ...meeting, classId: SEVEN_C } })).status, 400)
    assert.equal((await api.call('/appointments/999', { method: 'PUT', token, body: meeting })).status, 404)
  })

  it('löscht einen Termin (204) und meldet danach 404', async () => {
    const created = await api.call('/appointments', { method: 'POST', token, body: meeting })
    const url = `/appointments/${created.body.id}`
    assert.equal((await api.call(url, { method: 'DELETE', token })).status, 204)
    assert.equal((await api.call(url, { method: 'DELETE', token })).status, 404)
    assert.equal((await api.call('/appointments/abc', { method: 'DELETE', token })).status, 404)
  })

  it('entfernt Elternsprechtage mit, wenn der Schüler gelöscht wird', async () => {
    await api.call('/students/19', { method: 'DELETE', token })
    const res = await api.call('/calendar?classId=10', { token })
    assert.ok(res.body.events.every((e: Ev) => e.studentId !== 19))
    assert.equal(res.body.events.filter((e: Ev) => e.kind === 'Elternsprechtag').length, 2)
  })
})

describe('Validierung (Unit): Termine und Zeitraum', () => {
  it('parseAppointment setzt Klassentermin als Standardart', () => {
    const data = parseAppointment({ classId: '4', date: '2027-01-01', title: 'Feier' })
    assert.deepEqual([data.kind, data.classId, data.studentId], ['Klassentermin', 4, null])
  })

  it('parseRange lässt offene Grenzen zu', () => {
    assert.deepEqual(parseRange({}), { from: undefined, to: undefined })
    assert.deepEqual(parseRange({ to: '2027-01-01' }), { from: undefined, to: '2027-01-01' })
  })
})

describe('Frontend-Auslieferung und Migration', () => {
  it('liefert index.html für SPA-Pfade, aber JSON-404 für unbekannte API-Pfade', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sk-static-'))
    writeFileSync(join(dir, 'index.html'), '<!doctype html><title>SchulKompass</title>')
    mkdirSync(join(dir, 'assets'))
    writeFileSync(join(dir, 'assets', 'app.js'), 'console.log(1)')
    const staticApi = await startApi({ staticDir: dir })
    try {
      const base = staticApi.baseUrl.replace(/\/api$/, '')
      const spa = await fetch(`${base}/students/3`)
      assert.equal(spa.status, 200)
      assert.match(await spa.text(), /SchulKompass/)
      assert.match(await (await fetch(`${base}/assets/app.js`)).text(), /console\.log/)
      const missingApi = await staticApi.call('/gibt-es-nicht')
      assert.equal(missingApi.status, 404)
      assert.equal(missingApi.body.error.code, 'NOT_FOUND')
      assert.deepEqual((await staticApi.call('/health')).body, { status: 'ok' })
    } finally {
      await staticApi.close()
      rmSync(dir, { recursive: true })
    }
  })

  it('ergänzt users.student_id in Datenbanken einer früheren Version', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sk-migrate-'))
    const file = join(dir, 'old.db')
    const old = new Database(file)
    old.exec('CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, email TEXT, password_hash TEXT)')
    old.close()
    const db = openDb(file)
    const columns = (db.prepare('PRAGMA table_info(users)').all() as { name: string }[]).map((c) => c.name)
    assert.ok(columns.includes('student_id'))
    db.close()
    rmSync(dir, { recursive: true })
  })
})
