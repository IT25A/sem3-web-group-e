import { beforeEach, describe, it, expect } from 'vitest'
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
})
