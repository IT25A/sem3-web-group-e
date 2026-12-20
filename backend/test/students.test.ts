import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { startApi, type TestApi } from './helpers.ts'

let api: TestApi
let token: string
beforeEach(async () => {
  api = await startApi()
  token = await api.login()
})
afterEach(() => api.close())

const newStudent = {
  name: 'Lisa Neu',
  class: '8a',
  birthdate: '2012-01-01',
  email: 'lisa@schule.de',
  status: 'anwesend',
}

describe('GET /api/students (Pagination + Filter)', () => {
  it('liefert die Seed-Daten der Frontend-Mocks paginiert', async () => {
    const res = await api.call('/students?page=2&limit=5')
    assert.equal(res.status, 200)
    assert.equal(res.body.total, 19)
    assert.equal(res.body.totalPages, 4)
    assert.equal(res.body.page, 2)
    assert.deepEqual(
      res.body.items.map((s: { id: number }) => s.id),
      [6, 7, 8, 9, 10],
    )
    assert.deepEqual(Object.keys(res.body.items[0]).sort(), [
      'birthdate', 'class', 'classId', 'email', 'id', 'name', 'status',
    ])
  })

  it('filtert nach Klasse, Status und Name und kombiniert die Filter', async () => {
    const byClass = await api.call('/students?class=10a')
    assert.deepEqual(
      byClass.body.items.map((s: { name: string }) => s.name),
      ['Emilia Richter', 'Anna Müller', 'Jürgen Weiß', 'Hans Meyer'],
    )
    const byStatus = await api.call('/students?status=krank')
    assert.equal(byStatus.body.total, 2)
    const combined = await api.call('/students?class=10b&status=krank&name=müller')
    assert.deepEqual(
      combined.body.items.map((s: { id: number }) => s.id),
      [9],
    )
  })

  it('findet Namen unabhängig von Groß-/Kleinschreibung, auch mit Umlauten', async () => {
    const res = await api.call('/students?name=%C3%96ZLEM')
    assert.equal(res.body.total, 1)
    assert.equal(res.body.items[0].name, 'Özlem Kaya')
  })

  it('liefert für unbekannte Filterwerte eine leere Seite', async () => {
    const res = await api.call('/students?class=13z')
    assert.equal(res.body.total, 0)
    assert.deepEqual(res.body.items, [])
    assert.equal(res.body.totalPages, 1)
  })

  it('weist ungültige Parameter mit 400 ab', async () => {
    for (const query of ['status=tot', 'page=0', 'limit=500', 'page=abc']) {
      const res = await api.call(`/students?${query}`)
      assert.equal(res.status, 400, query)
      assert.equal(res.body.error.code, 'VALIDATION_ERROR')
    }
  })
})

describe('GET /api/students/stats', () => {
  it('berechnet die Kennzahlen aus der Datenbank', async () => {
    const res = await api.call('/students/stats')
    assert.equal(res.status, 200)
    assert.equal(res.body.total, 19)
    assert.equal(res.body.notPresent, 7)
    assert.deepEqual(res.body.perStatus, {
      anwesend: 12,
      krank: 2,
      entschuldigt: 4,
      unentschuldigt: 1,
    })
    assert.equal(res.body.perClass['10a'], 4)
    assert.equal(Object.keys(res.body.perClass)[0], '7b')
    assert.deepEqual(
      res.body.latest.map((s: { id: number }) => s.id),
      [19, 18, 17, 16, 15],
    )
  })
})

describe('GET /api/students/:id', () => {
  it('liefert Schüler inkl. Einträgen und Fehlzeiten', async () => {
    const res = await api.call('/students/1')
    assert.equal(res.status, 200)
    assert.equal(res.body.name, 'Lukas Bergmann')
    assert.deepEqual(
      res.body.entries.map((e: { type: string }) => e.type),
      ['Bemerkung', 'Note'],
    )

    const absent = await api.call('/students/2')
    assert.equal(absent.body.absences.length, 1)
    assert.equal(absent.body.absences[0].date, '2026-12-11')
    assert.equal(absent.body.absences[0].status, 'entschuldigt')
  })

  it('antwortet mit 404 bei unbekannter oder ungültiger ID', async () => {
    assert.equal((await api.call('/students/999')).status, 404)
    assert.equal((await api.call('/students/abc')).status, 404)
  })
})

describe('Schüler anlegen, ändern, löschen', () => {
  it('POST legt den Schüler persistent an (201 + Location)', async () => {
    const res = await api.call('/students', { method: 'POST', body: newStudent, token })
    assert.equal(res.status, 201)
    assert.equal(res.body.id, 20)
    assert.equal(res.headers.get('location'), '/api/students/20')
    assert.equal((await api.call('/students/20')).body.name, 'Lisa Neu')
    assert.equal((await api.call('/students/stats')).body.total, 20)
  })

  it('POST validiert Felder und verlangt eine existierende Klasse (400)', async () => {
    const invalid = await api.call('/students', {
      method: 'POST',
      token,
      body: { name: 'X', class: '8a', birthdate: '2012-02-30', email: 'nope', status: 'tot' },
    })
    assert.equal(invalid.status, 400)
    assert.equal(invalid.body.error.details.length, 4)

    const unknownClass = await api.call('/students', {
      method: 'POST',
      token,
      body: { ...newStudent, class: '13z' },
    })
    assert.equal(unknownClass.status, 400)
    assert.match(unknownClass.body.error.message, /13z/)
  })

  it('POST akzeptiert leere E-Mail und setzt den Status standardmäßig auf anwesend', async () => {
    const res = await api.call('/students', {
      method: 'POST',
      token,
      body: { name: 'Ohne Mail', class: '7a', birthdate: '2013-05-05' },
    })
    assert.equal(res.status, 201)
    assert.equal(res.body.email, '')
    assert.equal(res.body.status, 'anwesend')
  })

  it('PUT ersetzt die Daten (200), inkl. Klassenwechsel', async () => {
    const res = await api.call('/students/1', {
      method: 'PUT',
      token,
      body: { ...newStudent, name: 'Lukas B.', class: '9b', status: 'krank' },
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.class, '9b')
    assert.equal((await api.call('/students/1')).body.status, 'krank')
  })

  it('PUT und DELETE liefern 404 bei unbekannter ID', async () => {
    const put = await api.call('/students/999', { method: 'PUT', token, body: newStudent })
    assert.equal(put.status, 404)
    assert.equal((await api.call('/students/999', { method: 'DELETE', token })).status, 404)
  })

  it('DELETE entfernt den Schüler samt Einträgen und Anwesenheiten (204)', async () => {
    const res = await api.call('/students/2', { method: 'DELETE', token })
    assert.equal(res.status, 204)
    assert.equal(res.body, null)
    assert.equal((await api.call('/students/2')).status, 404)
    const left = api.db.prepare('SELECT COUNT(*) AS n FROM entries WHERE student_id = 2').get() as { n: number }
    const att = api.db.prepare('SELECT COUNT(*) AS n FROM attendance WHERE student_id = 2').get() as { n: number }
    assert.deepEqual([left.n, att.n], [0, 0])
  })
})

describe('POST /api/students/:id/entries', () => {
  const entry = { type: 'Bemerkung', date: '2026-12-18', note: 'Top Mitarbeit' }

  it('legt einen Eintrag an (201), der im Detail erscheint', async () => {
    const res = await api.call('/students/1/entries', { method: 'POST', token, body: entry })
    assert.equal(res.status, 201)
    assert.equal(res.body.id, 4)
    const detail = await api.call('/students/1')
    assert.equal(detail.body.entries.at(-1).note, 'Top Mitarbeit')
  })

  it('liefert 404 für unbekannten Schüler und 400 für ungültige Daten', async () => {
    assert.equal((await api.call('/students/999/entries', { method: 'POST', token, body: entry })).status, 404)
    const bad = await api.call('/students/1/entries', {
      method: 'POST',
      token,
      body: { type: 'Lob', date: 'gestern', note: '' },
    })
    assert.equal(bad.status, 400)
    assert.equal(bad.body.error.details.length, 3)
  })
})
