import { describe, it, expect } from 'vitest'
import { login, register } from '../auth'
import { ApiError } from '../client'

describe('auth API (Mock)', () => {
  it('meldet mit gültigen Zugangsdaten an und wirft ApiError 401 bei falschen Daten', async () => {
    const session = await login({ email: 'LEHRER@schule.de', password: 'schulkompass123' })
    expect(session.token).toContain('mock-token-')
    expect(session.user.email).toBe('lehrer@schule.de')

    await expect(login({ email: 'lehrer@schule.de', password: 'wrong' })).rejects.toBeInstanceOf(
      ApiError,
    )
    await expect(login({ email: 'lehrer@schule.de', password: 'wrong' })).rejects.toMatchObject({
      status: 401,
    })
  })

  it('registriert einen neuen Benutzer und verhindert doppelte E-Mails (409)', async () => {
    const uniqueEmail = `neu-${Date.now()}@schule.de`
    const created = await register({
      name: ' Clara Test ',
      email: uniqueEmail,
      subject: 'Biologie',
      password: 'password123',
    })
    expect(created.user.name).toBe('Clara Test')
    expect(created.user.role).toBe('Lehrer')

    await expect(
      register({
        name: 'Dup',
        email: uniqueEmail,
        subject: 'Biologie',
        password: 'password123',
      }),
    ).rejects.toMatchObject({ status: 409 })
  })
})
