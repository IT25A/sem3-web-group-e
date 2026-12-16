import { afterEach, beforeEach, describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../App.vue'
import { clearSession, setSession } from '../stores/auth'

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

  it('zeigt Navigation je nach Auth-Zustand', async () => {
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
  })
})
