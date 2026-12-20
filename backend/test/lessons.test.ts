import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { todayIso } from '../src/validation.ts'
import { startApi, type TestApi } from './helpers.ts'

let api: TestApi
let token: string
beforeEach(async () => {
  api = await startApi()
  token = await api.login()
})
afterEach(() => api.close())

const TEN_A = 10
const newLesson = {
  classId: TEN_A,
  subject: 'Physik',
  date: '2026-12-15',
  period: 3,
  topic: 'Optik',
  homework: 'Aufgaben 1-4',
}

describe('GET /api/lessons', () => {
  it('liefert den Stundenplan gefiltert nach Klasse und Datum', async () => {
    const res = await api.call(`/lessons?classId=${TEN_A}&date=2026-12-11`)
    assert.equal(res.status, 200)
    assert.deepEqual(
      res.body.map((l: { subject: string; period: number }) => [l.period, l.subject]),
      [[1, 'Mathematik'], [2, 'Deutsch']],
    )
    assert.equal(res.body[0].className, '10a')
    assert.equal(res.body[0].teacher, 'Max Mustermann')
  })

  it('funktioniert mit einzelnen oder ohne Filter und unterstützt Fach-Suche', async () => {
    assert.equal((await api.call('/lessons')).body.length, 5)
    assert.equal((await api.call('/lessons?date=2026-12-12')).body.length, 2)
    assert.equal((await api.call('/lessons?subject=MATHE')).body.length, 2)
    assert.deepEqual((await api.call('/lessons?classId=1&date=2026-12-11')).body, [])
  })

  it('weist ungültige Filter mit 400 ab', async () => {
    assert.equal((await api.call('/lessons?classId=abc')).status, 400)
    assert.equal((await api.call('/lessons?date=11.12.2026')).status, 400)
  })
})

describe('GET /api/lessons/:id', () => {
  it('liefert die Stunde mit Anwesenheit aller Schüler der Klasse (null = nicht erfasst)', async () => {
    const created = await api.call('/lessons', { method: 'POST', token, body: newLesson })
    const res = await api.call(`/lessons/${created.body.id}`)
    assert.equal(res.status, 200)
    assert.equal(res.body.attendance.length, 4)
    assert.ok(res.body.attendance.every((a: { status: null }) => a.status === null))

    const seeded = await api.call('/lessons/1')
    const emilia = seeded.body.attendance.find((a: { studentId: number }) => a.studentId === 2)
    assert.equal(emilia.status, 'entschuldigt')
  })

  it('liefert 404 für unbekannte Stunden', async () => {
    assert.equal((await api.call('/lessons/999')).status, 404)
  })
})

describe('POST /api/lessons', () => {
  it('erstellt einen Klassenbuch-Eintrag (201) mit der angemeldeten Lehrkraft', async () => {
    const res = await api.call('/lessons', { method: 'POST', token, body: newLesson })
    assert.equal(res.status, 201)
    assert.equal(res.body.id, 6)
    assert.equal(res.body.teacher, 'Max Mustermann')
    assert.equal(res.body.homework, 'Aufgaben 1-4')
    assert.equal(res.headers.get('location'), '/api/lessons/6')
    assert.equal((await api.call(`/lessons?classId=${TEN_A}&date=2026-12-15`)).body.length, 1)
  })

  it('setzt Stunde auf 1 und Hausaufgabe auf leer, wenn sie fehlen', async () => {
    const { period: _p, homework: _h, ...minimal } = newLesson
    const res = await api.call('/lessons', { method: 'POST', token, body: minimal })
    assert.equal(res.status, 201)
    assert.equal(res.body.period, 1)
    assert.equal(res.body.homework, '')
  })

  it('validiert Pflichtfelder, Datum, Stunde und Klasse (400)', async () => {
    const bad = await api.call('/lessons', {
      method: 'POST',
      token,
      body: { classId: TEN_A, subject: '', date: '2026-13-01', period: 11, topic: '' },
    })
    assert.equal(bad.status, 400)
    assert.equal(bad.body.error.details.length, 4)
    assert.equal((await api.call('/lessons', { method: 'POST', token, body: { ...newLesson, classId: undefined } })).status, 400)
    assert.equal((await api.call('/lessons', { method: 'POST', token, body: { ...newLesson, classId: 999 } })).status, 400)
  })

  it('verlangt Anmeldung (401)', async () => {
    assert.equal((await api.call('/lessons', { method: 'POST', body: newLesson })).status, 401)
  })
})

describe('PUT /api/lessons/:id', () => {
  it('bearbeitet den Eintrag (200)', async () => {
    const res = await api.call('/lessons/1', {
      method: 'PUT',
      token,
      body: { subject: 'Mathematik', date: '2026-12-11', period: 2, topic: 'Parabeln', homework: 'keine' },
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.topic, 'Parabeln')
    assert.equal(res.body.period, 2)
    assert.equal(res.body.classId, TEN_A)
  })

  it('verbietet den Klassenwechsel und liefert 404 bei unbekannter Stunde', async () => {
    const change = await api.call('/lessons/1', { method: 'PUT', token, body: { ...newLesson, classId: 1 } })
    assert.equal(change.status, 400)
    assert.equal((await api.call('/lessons/999', { method: 'PUT', token, body: newLesson })).status, 404)
  })
})

describe('DELETE /api/lessons/:id', () => {
  it('löscht Stunde und zugehörige Anwesenheiten (204)', async () => {
    assert.equal((await api.call('/lessons/1', { method: 'DELETE', token })).status, 204)
    assert.equal((await api.call('/lessons/1')).status, 404)
    const left = api.db.prepare('SELECT COUNT(*) AS n FROM attendance WHERE lesson_id = 1').get() as { n: number }
    assert.equal(left.n, 0)
    assert.equal((await api.call('/lessons/1', { method: 'DELETE', token })).status, 404)
  })
})

describe('PUT /api/lessons/:id/attendance', () => {
  it('erfasst die Anwesenheit und überschreibt sie idempotent', async () => {
    const first = await api.call('/lessons/2/attendance', {
      method: 'PUT',
      token,
      body: { studentId: 8, status: 'krank', note: 'Grippe' },
    })
    assert.equal(first.status, 200)
    assert.deepEqual(first.body, {
      lessonId: 2,
      studentId: 8,
      studentName: 'Anna Müller',
      status: 'krank',
      note: 'Grippe',
    })
    await api.call('/lessons/2/attendance', {
      method: 'PUT',
      token,
      body: { studentId: 8, status: 'anwesend' },
    })
    const detail = await api.call('/lessons/2')
    const anna = detail.body.attendance.find((a: { studentId: number }) => a.studentId === 8)
    assert.deepEqual([anna.status, anna.note], ['anwesend', ''])
    const rows = api.db.prepare('SELECT COUNT(*) AS n FROM attendance WHERE lesson_id = 2 AND student_id = 8').get() as { n: number }
    assert.equal(rows.n, 1)
  })

  it('zeigt Fehlzeiten im Schülerdetail ("wann war er krank?")', async () => {
    await api.call('/lessons/2/attendance', {
      method: 'PUT',
      token,
      body: { studentId: 8, status: 'krank' },
    })
    const detail = await api.call('/students/8')
    assert.deepEqual(
      detail.body.absences.map((a: { date: string; subject: string; status: string }) => [a.date, a.subject, a.status]),
      [['2026-12-11', 'Deutsch', 'krank']],
    )
  })

  it('aktualisiert den Tagesstatus des Schülers nur bei Stunden von heute', async () => {
    const past = await api.call('/lessons/2/attendance', {
      method: 'PUT',
      token,
      body: { studentId: 8, status: 'krank' },
    })
    assert.equal(past.status, 200)
    assert.equal((await api.call('/students/8')).body.status, 'anwesend')

    const today = await api.call('/lessons', {
      method: 'POST',
      token,
      body: { ...newLesson, date: todayIso() },
    })
    await api.call(`/lessons/${today.body.id}/attendance`, {
      method: 'PUT',
      token,
      body: { studentId: 8, status: 'krank' },
    })
    assert.equal((await api.call('/students/8')).body.status, 'krank')
  })

  it('lehnt Schüler fremder Klassen, ungültigen Status und fehlende Stunden ab', async () => {
    const wrongClass = await api.call('/lessons/1/attendance', {
      method: 'PUT',
      token,
      body: { studentId: 1, status: 'krank' },
    })
    assert.equal(wrongClass.status, 400)
    const badStatus = await api.call('/lessons/1/attendance', {
      method: 'PUT',
      token,
      body: { studentId: 8, status: 'tot' },
    })
    assert.equal(badStatus.status, 400)
    const missing = await api.call('/lessons/999/attendance', {
      method: 'PUT',
      token,
      body: { studentId: 8, status: 'krank' },
    })
    assert.equal(missing.status, 404)
  })

  it('verlangt Anmeldung (401)', async () => {
    const res = await api.call('/lessons/1/attendance', { method: 'PUT', body: { studentId: 8, status: 'krank' } })
    assert.equal(res.status, 401)
  })
})
