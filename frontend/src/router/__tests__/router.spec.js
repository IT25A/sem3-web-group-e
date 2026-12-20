import { beforeEach, describe, it, expect } from 'vitest'
import router, { authGuard, routes } from '../index'
import { clearSession, setSession } from '../../stores/auth'

beforeEach(() => {
  localStorage.clear()
  clearSession()
})

describe('router', () => {
  it('definiert alle 13 Unterseiten plus 404-Fallback und lädt alle Lazy-Komponenten', async () => {
    expect(routes).toHaveLength(14)
    const names = routes.map((r) => r.name)
    expect(names).toEqual([
      'home',
      'login',
      'register',
      'students',
      'student-new',
      'student-detail',
      'student-edit',
      'classes',
      'classbook',
      'saved',
      'profile',
      'about',
      'imprint',
      'not-found',
    ])

    for (const route of routes) {
      const mod = await route.component()
      expect(mod.default).toBeTruthy()
    }
  })

  it('leitet unangemeldete Nutzer auf geschützten Routen zum Login um', async () => {
    await router.push('/profile')
    await router.isReady()

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/profile')
  })

  it('schützt alle Schul-Seiten (Schüler, Klassen, Klassenbuch)', async () => {
    for (const path of ['/students', '/students/1', '/classes', '/classbook']) {
      await router.push(path)
      expect([path, router.currentRoute.value.name]).toEqual([path, 'login'])
    }
  })

  it('erlaubt angemeldeten Nutzern den Zugriff und setzt den Seitentitel', async () => {
    setSession({
      user: { name: 'Max', email: 'lehrer@schule.de', subject: 'Mathe' },
      token: 'tok-1',
    })

    await router.push('/profile')
    await router.isReady()

    expect(router.currentRoute.value.name).toBe('profile')
    expect(document.title).toBe('Profil – SchulKompass')

    authGuard({ meta: {} })
    expect(document.title).toBe('SchulKompass')
  })

  it('löst unbekannte Pfade auf die 404-Route auf und unterstützt scrollBehavior', async () => {
    await router.push('/unbekannter-pfad')
    await router.isReady()

    expect(router.currentRoute.value.name).toBe('not-found')
    expect(document.title).toBe('404 – SchulKompass')

    expect(router.options.scrollBehavior({}, {}, { top: 120, left: 0 })).toEqual({
      top: 120,
      left: 0,
    })
    expect(router.options.scrollBehavior({}, {}, null)).toEqual({ top: 0 })
  })
})
