import { beforeEach, describe, it, expect } from 'vitest'
import router from '../index'
import { clearSession, setSession } from '../../stores/auth'

beforeEach(() => {
  localStorage.clear()
  clearSession()
})

describe('router', () => {
  it('leitet unangemeldete Nutzer auf geschützten Routen zum Login um', async () => {
    await router.push('/profile')
    await router.isReady()

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/profile')
  })

  it('erlaubt angemeldeten Nutzern den Zugriff und setzt den Seitentitel', async () => {
    setSession({
      user: { name: 'Max', email: 'lehrer@schule.de', subject: 'Mathe', role: 'Lehrer' },
      token: 'tok-1',
    })

    await router.push('/profile')
    await router.isReady()

    expect(router.currentRoute.value.name).toBe('profile')
    expect(document.title).toBe('Profil – SchulKompass')
  })
})
