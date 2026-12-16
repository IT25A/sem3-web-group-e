import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import HomeView from '../HomeView.vue'
import StatsView from '../StatsView.vue'
import AboutView from '../AboutView.vue'
import ImprintView from '../ImprintView.vue'

const RouterLinkStub = { template: '<a><slot /></a>' }
const mountView = (component) =>
  mount(component, { global: { stubs: { RouterLink: RouterLinkStub } } })

describe('HomeView', () => {
  it('zeigt Kennzahlen und zuletzt angelegte Schüler', async () => {
    const wrapper = mountView(HomeView)
    await flushPromises()
    expect(wrapper.get('[data-test="total"]').text()).toBe('18')
    expect(wrapper.get('[data-test="absent"]').text()).toBe('7')
    expect(wrapper.text()).toContain('Noah Hoffmann')
  })
})

describe('StatsView', () => {
  it('zeigt Schüler pro Klasse und pro Status', async () => {
    const wrapper = mountView(StatsView)
    await flushPromises()
    expect(wrapper.findAll('[data-test="class-row"]').length).toBeGreaterThan(0)
    expect(wrapper.findAll('[data-test="status-row"]')).toHaveLength(4)
  })
})

describe('AboutView', () => {
  it('zeigt den API-Status als online', async () => {
    const wrapper = mountView(AboutView)
    await flushPromises()
    expect(wrapper.get('[data-test="api-status"]').text()).toBe('online')
  })
})

describe('ImprintView', () => {
  it('rendert das Impressum', () => {
    const wrapper = mountView(ImprintView)
    expect(wrapper.find('h1').text()).toBe('Impressum')
  })
})
