import { afterEach, beforeEach, describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../App.vue'
import { clearSession, isAuthenticated, setSession } from '../stores/auth'
import { currentTheme, THEME_KEY } from '../stores/theme'
import { clearToasts } from '../stores/toast'

let wrapper

function mountApp() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<main><h1>Start</h1></main>' } },
      { path: '/students', component: { template: '<main />' } },
      { path: '/saved', component: { template: '<main />' } },
      { path: '/stats', component: { template: '<main />' } },
      { path: '/profile', component: { template: '<main />' } },
      { path: '/login', component: { template: '<main />' } },
      { path: '/register', component: { template: '<main />' } },
      { path: '/about', component: { template: '<main />' } },
      { path: '/imprint', component: { template: '<main />' } },
    ],
  })
  wrapper = mount(App, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  return { wrapper, router }
}

beforeEach(() => {
  localStorage.clear()
  clearSession()
  clearToasts()
  delete document.documentElement.dataset.theme
  currentTheme.value = 'light'
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('App', () => {
  it('setzt den Fokus per Skip-Link auf das main-Element', async () => {
    const { router } = mountApp()
    await router.push('/')
    await router.isReady()

    await wrapper.find('.skip-link').trigger('click')

    const main = document.querySelector('main')
    expect(main.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(main)
  })

  it('zeigt Navigation je nach Auth-Zustand und ermöglicht Logout', async () => {
    const { router } = mountApp()
    await router.push('/')
    await router.isReady()

    expect(wrapper.text()).toContain('Login')
    expect(wrapper.text()).not.toContain('Logout')

    setSession({
      user: { name: 'Max', email: 'lehrer@schule.de', subject: 'Mathe', role: 'Lehrer' },
      token: 'tok-1',
    })
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Profil')
    expect(wrapper.text()).toContain('Logout')

    await wrapper.find('.nav-logout').trigger('click')
    await flushPromises()
    expect(isAuthenticated.value).toBe(false)
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('schaltet das Farbschema über den Header-Button um und steuert das mobile Menü', async () => {
    const { router } = mountApp()
    await router.push('/')
    await router.isReady()

    await wrapper.find('.theme-toggle').trigger('click')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')

    const menuToggle = wrapper.find('.menu-toggle')
    expect(menuToggle.attributes('aria-expanded')).toBe('false')
    await menuToggle.trigger('click')
    expect(menuToggle.attributes('aria-expanded')).toBe('true')

    await wrapper.find('.app-header').trigger('keydown.escape')
    expect(menuToggle.attributes('aria-expanded')).toBe('false')

    await menuToggle.trigger('click')
    expect(menuToggle.attributes('aria-expanded')).toBe('true')
    await router.push('/students')
    await flushPromises()
    expect(menuToggle.attributes('aria-expanded')).toBe('false')
  })
})
