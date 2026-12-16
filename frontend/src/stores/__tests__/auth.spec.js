import { beforeEach, describe, it, expect, vi } from 'vitest'
import { authState, clearSession, getToken, isAuthenticated, setSession } from '../auth'

beforeEach(() => {
  localStorage.clear()
  clearSession()
})

describe('auth store', () => {
  it('speichert und löscht eine Session inklusive LocalStorage', () => {
    expect(isAuthenticated.value).toBe(false)
    expect(getToken()).toBeNull()

    const user = {
      name: 'Max Mustermann',
      email: 'lehrer@schule.de',
      subject: 'Mathe',
      role: 'Lehrer',
    }
    setSession({ user, token: 'tok-123' })

    expect(isAuthenticated.value).toBe(true)
    expect(getToken()).toBe('tok-123')
    expect(authState.user).toEqual(user)
    expect(JSON.parse(localStorage.getItem('schulkompass.auth'))).toEqual({
      user,
      token: 'tok-123',
    })

    clearSession()
    expect(isAuthenticated.value).toBe(false)
    expect(getToken()).toBeNull()
    expect(localStorage.getItem('schulkompass.auth')).toBeNull()
  })

  it('lädt eine gültige Session aus LocalStorage beim Modulstart', async () => {
    const saved = {
      user: { name: 'Lisa', email: 'lisa@schule.de', subject: 'Deutsch', role: 'Lehrer' },
      token: 'persisted-token',
    }
    localStorage.setItem('schulkompass.auth', JSON.stringify(saved))

    vi.resetModules()
    const mod = await import('../auth')
    expect(mod.isAuthenticated.value).toBe(true)
    expect(mod.getToken()).toBe('persisted-token')
    expect(mod.authState.user).toEqual(saved.user)
  })

  it('ignoriert defektes JSON im LocalStorage beim Modulstart', async () => {
    localStorage.setItem('schulkompass.auth', '{kaputt')

    vi.resetModules()
    const mod = await import('../auth')
    expect(mod.isAuthenticated.value).toBe(false)
    expect(mod.getToken()).toBeNull()
    expect(mod.authState.user).toBeNull()
  })
})
