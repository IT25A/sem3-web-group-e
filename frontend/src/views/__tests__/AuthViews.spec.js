import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import LoginView from '../LoginView.vue'
import RegisterView from '../RegisterView.vue'
import ProfileView from '../ProfileView.vue'
import { clearSession, isAuthenticated, setSession } from '../../stores/auth'
import { currentTheme } from '../../stores/theme'

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component: LoginView },
      { path: '/register', name: 'register', component: RegisterView },
      { path: '/profile', name: 'profile', component: ProfileView, meta: { requiresAuth: true } },
      { path: '/students', name: 'students', component: { template: '<div />' } },
      { path: '/students/new', name: 'student-new', component: { template: '<div />' } },
    ],
  })
}

beforeEach(() => {
  localStorage.clear()
  clearSession()
  delete document.documentElement.dataset.theme
  currentTheme.value = 'light'
})

afterEach(() => vi.restoreAllMocks())

describe('AuthViews', () => {
  it('meldet mit Demo-Account an, leitet weiter und zeigt Fehler bei falschem Passwort', async () => {
    const router = makeRouter()
    await router.push('/login?redirect=/students/new')
    await router.isReady()

    const wrapper = mount(LoginView, { global: { plugins: [router] } })

    await wrapper.find('.hint-box button').trigger('click')
    expect(wrapper.find('#login-email').element.value).toBe('lehrer@schule.de')

    await wrapper.find('#login-email').setValue('lehrer@schule.de')
    await wrapper.find('#login-password').setValue('falsch')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(isAuthenticated.value).toBe(false)
    expect(wrapper.text()).toContain('E-Mail oder Passwort falsch.')

    await wrapper.find('#login-password').setValue('schulkompass123')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(isAuthenticated.value).toBe(true)
    expect(router.currentRoute.value.path).toBe('/students/new')
  })

  it('prüft Passwort-Übereinstimmung bei der Registrierung und legt neuen Nutzer an', async () => {
    const router = makeRouter()
    await router.push('/register')
    await router.isReady()

    const wrapper = mount(RegisterView, { global: { plugins: [router] } })

    await wrapper.find('#reg-name').setValue('Erika Muster')
    await wrapper.find('#reg-email').setValue('erika@schule.de')
    await wrapper.find('#reg-subject').setValue('Deutsch')
    await wrapper.find('#reg-password').setValue('geheim123')
    await wrapper.find('#reg-password-confirm').setValue('anders123')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Passwörter stimmen nicht überein.')
    expect(isAuthenticated.value).toBe(false)

    await wrapper.find('#reg-password-confirm').setValue('geheim123')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(isAuthenticated.value).toBe(true)
    expect(router.currentRoute.value.path).toBe('/students')
  })

  it('zeigt Profildaten, schaltet Theme um und loggt aus', async () => {
    setSession({
      token: 'tok-abc',
      user: { name: 'Max Mustermann', email: 'lehrer@schule.de', subject: 'Mathe', role: 'Lehrer' },
    })
    const router = makeRouter()
    await router.push('/profile')
    await router.isReady()

    const wrapper = mount(ProfileView, { global: { plugins: [router] } })
    expect(wrapper.text()).toContain('Max Mustermann')
    expect(wrapper.text()).toContain('lehrer@schule.de')

    const themeButtons = wrapper.findAll('.theme-actions button')
    await themeButtons[1].trigger('click')
    expect(localStorage.getItem('schulkompass.theme')).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')

    await wrapper.find('.logout-btn').trigger('click')
    await flushPromises()
    expect(isAuthenticated.value).toBe(false)
    expect(router.currentRoute.value.path).toBe('/login')
  })
})
