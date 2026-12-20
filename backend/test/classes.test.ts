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

describe('GET /api/classes', () => {
  it('liefert alle Klassen mit Schülerzahl, nach Jahrgang sortiert', async () => {
    const res = await api.call('/classes')
    assert.equal(res.status, 200)
    assert.equal(res.body.length, 12)
    assert.deepEqual(
      res.body.map((c: { name: string }) => c.name).filter((_: string, i: number) => i === 0 || i === 11),
      ['7a', '10c'],
    )
    const tenA = res.body.find((c: { name: string }) => c.name === '10a')
    assert.equal(tenA.studentCount, 4)
  })
})

describe('POST /api/classes', () => {
  it('legt eine Klasse an (201 + Location) und normalisiert den Namen', async () => {
    const res = await api.call('/classes', { method: 'POST', token, body: { name: ' 7D ' } })
    assert.equal(res.status, 201)
    assert.deepEqual(res.body, { id: 13, name: '7d', studentCount: 0 })
    assert.equal(res.headers.get('location'), '/api/classes/13')
  })

  it('lehnt Duplikate mit 409 und ungültige Namen mit 400 ab', async () => {
    const dup = await api.call('/classes', { method: 'POST', token, body: { name: '10A' } })
    assert.equal(dup.status, 409)
    assert.equal(dup.body.error.code, 'CLASS_EXISTS')
    const bad = await api.call('/classes', { method: 'POST', token, body: { name: 'Klasse 7' } })
    assert.equal(bad.status, 400)
  })

  it('verlangt Anmeldung (401)', async () => {
    assert.equal((await api.call('/classes', { method: 'POST', body: { name: '7d' } })).status, 401)
  })
})

describe('GET /api/classes/:id/students', () => {
  it('listet die Schüler einer Klasse', async () => {
    const classes = await api.call('/classes')
    const tenA = classes.body.find((c: { name: string }) => c.name === '10a')
    const res = await api.call(`/classes/${tenA.id}/students`)
    assert.equal(res.status, 200)
    assert.equal(res.body.total, 4)
    assert.ok(res.body.items.every((s: { class: string }) => s.class === '10a'))
  })

  it('unterstützt zusätzlich Namens- und Statusfilter sowie Pagination', async () => {
    const res = await api.call('/classes/10/students?name=anna&limit=1')
    assert.equal(res.body.total, 1)
    assert.equal(res.body.items[0].name, 'Anna Müller')
    const none = await api.call('/classes/10/students?status=krank')
    assert.equal(none.body.total, 0)
  })

  it('liefert 404 für unbekannte Klassen', async () => {
    const res = await api.call('/classes/999/students')
    assert.equal(res.status, 404)
    assert.equal(res.body.error.code, 'NOT_FOUND')
  })
})

describe('POST /api/classes/:id/students', () => {
  it('fügt einen Schüler zur Klasse aus der URL hinzu (201)', async () => {
    const res = await api.call('/classes/1/students', {
      method: 'POST',
      token,
      body: { name: 'Neu Hinzu', birthdate: '2013-09-09' },
    })
    assert.equal(res.status, 201)
    assert.equal(res.body.class, '7a')
    assert.equal((await api.call('/classes/1/students')).body.total, 1)
  })

  it('validiert den Body (400) und kennt nur existierende Klassen (404)', async () => {
    const bad = await api.call('/classes/1/students', { method: 'POST', token, body: { name: 'X' } })
    assert.equal(bad.status, 400)
    const missing = await api.call('/classes/999/students', {
      method: 'POST',
      token,
      body: { name: 'Neu Hinzu', birthdate: '2013-09-09' },
    })
    assert.equal(missing.status, 404)
  })
})

describe('DELETE /api/classes/:id', () => {
  it('löscht nur leere Klassen (409 sonst)', async () => {
    const full = await api.call('/classes/10', { method: 'DELETE', token })
    assert.equal(full.status, 409)
    assert.equal(full.body.error.code, 'CLASS_NOT_EMPTY')

    const empty = await api.call('/classes/1', { method: 'DELETE', token })
    assert.equal(empty.status, 204)
    assert.equal((await api.call('/classes')).body.length, 11)
    assert.equal((await api.call('/classes/1', { method: 'DELETE', token })).status, 404)
  })
})
