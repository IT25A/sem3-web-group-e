import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { startApi, type TestApi } from './helpers.ts'

let api: TestApi
beforeEach(async () => {
  api = await startApi()
})
afterEach(() => api.close())

const newTeacher = {
  name: 'Anna Beispiel',
  email: 'anna@schule.de',
  subject: 'Physik',
  password: 'geheim123',
}

describe('POST /api/auth/register', () => {
  it('legt eine Lehrkraft an (201) und liefert ein nutzbares Token', async () => {
    const res = await api.call('/auth/register', { method: 'POST', body: newTeacher })
    assert.equal(res.status, 201)
    assert.deepEqual(res.body.user, {
      name: 'Anna Beispiel',
      email: 'anna@schule.de',
      subject: 'Physik',
      role: 'Lehrer',
    })
    assert.ok(!JSON.stringify(res.body).includes('geheim123'))

    const created = await api.call('/classes', {
      method: 'POST',
      body: { name: '7d' },
      token: res.body.token,
    })
    assert.equal(created.status, 201)
  })

  it('speichert nur einen Hash, nie das Passwort', async () => {
    await api.call('/auth/register', { method: 'POST', body: newTeacher })
    const row = api.db.prepare('SELECT password_hash FROM users WHERE email = ?').get(newTeacher.email) as {
      password_hash: string
    }
    assert.match(row.password_hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/)
  })

  it('lehnt eine doppelte E-Mail (auch in anderer Schreibweise) mit 409 ab', async () => {
    await api.call('/auth/register', { method: 'POST', body: newTeacher })
    const res = await api.call('/auth/register', {
      method: 'POST',
      body: { ...newTeacher, email: 'ANNA@schule.de' },
    })
    assert.equal(res.status, 409)
    assert.equal(res.body.error.code, 'EMAIL_EXISTS')
  })

  it('validiert die Eingaben (400)', async () => {
    const res = await api.call('/auth/register', {
      method: 'POST',
      body: { name: 'A', email: 'kaputt', subject: '', password: '123' },
    })
    assert.equal(res.status, 400)
    assert.equal(res.body.error.code, 'VALIDATION_ERROR')
    assert.equal(res.body.error.details.length, 4)
  })
})

describe('POST /api/auth/login', () => {
  it('meldet ein Seed-Konto an (200)', async () => {
    const res = await api.call('/auth/login', {
      method: 'POST',
      body: { email: ' lehrer@schule.de ', password: 'schulkompass123' },
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.user.role, 'Lehrer')
    assert.equal(typeof res.body.token, 'string')
  })

  it('liefert bei Schülerkonten die Klasse im Profil', async () => {
    const res = await api.call('/auth/login', {
      method: 'POST',
      body: { email: 'schueler@schule.de', password: 'schulkompass' },
    })
    assert.equal(res.body.user.role, 'Schueler')
    assert.equal(res.body.user.class, '10a')
  })

  it('antwortet bei falschem Passwort und unbekannter E-Mail identisch mit 401', async () => {
    const wrongPassword = await api.call('/auth/login', {
      method: 'POST',
      body: { email: 'lehrer@schule.de', password: 'falsch' },
    })
    const unknown = await api.call('/auth/login', {
      method: 'POST',
      body: { email: 'niemand@schule.de', password: 'egal' },
    })
    assert.equal(wrongPassword.status, 401)
    assert.deepEqual(wrongPassword.body, unknown.body)
    assert.equal(wrongPassword.body.error.code, 'INVALID_CREDENTIALS')
  })
})

describe('Zugriffsschutz', () => {
  it('verlangt für schreibende Endpoints ein Token (401)', async () => {
    const res = await api.call('/students/1', { method: 'DELETE' })
    assert.equal(res.status, 401)
    assert.equal(res.body.error.code, 'UNAUTHORIZED')
  })

  it('lehnt ein ungültiges Token mit 401 ab', async () => {
    const res = await api.call('/students/1', { method: 'DELETE', token: 'abc' })
    assert.equal(res.status, 401)
  })

  it('lehnt abgelaufene Sessions ab', async () => {
    const token = await api.login()
    api.db.prepare("UPDATE sessions SET created_at = datetime('now', '-8 days')").run()
    const res = await api.call('/students/1', { method: 'DELETE', token })
    assert.equal(res.status, 401)
  })

  it('verweigert Schülern Schreibzugriff (403), erlaubt aber Lesen ohne Login', async () => {
    const token = await api.login('schueler@schule.de', 'schulkompass')
    const res = await api.call('/students/1', { method: 'DELETE', token })
    assert.equal(res.status, 403)
    assert.equal(res.body.error.code, 'FORBIDDEN')
    assert.equal((await api.call('/students/1')).status, 200)
  })

  it('erlaubt dem Sekretariat Schülerpflege, aber keine Klassenbucheinträge', async () => {
    const token = await api.login('sekretariat@schule.de', 'schulkompass321')
    assert.equal((await api.call('/students/18', { method: 'DELETE', token })).status, 204)
    const lesson = await api.call('/lessons', {
      method: 'POST',
      token,
      body: { classId: 1, subject: 'Kunst', date: '2026-12-15', topic: 'Skizzen' },
    })
    assert.equal(lesson.status, 403)
  })
})
