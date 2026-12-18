import { afterEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import HomeView from '../HomeView.vue'
import StatsView from '../StatsView.vue'
import AboutView from '../AboutView.vue'
import ImprintView from '../ImprintView.vue'
import NotFoundView from '../NotFoundView.vue'
import * as studentsApi from '../../api/students'

const RouterLinkStub = { template: '<a><slot /></a>' }
const mountView = (component) =>
  mount(component, { global: { stubs: { RouterLink: RouterLinkStub } } })

afterEach(() => vi.restoreAllMocks())

describe('HomeView', () => {
  it('zeigt Kennzahlen und zuletzt angelegte Schüler', async () => {
    const wrapper = mountView(HomeView)
    await flushPromises()
    expect(wrapper.get('[data-test="total"]').text()).toBe('18')
    expect(wrapper.get('[data-test="absent"]').text()).toBe('7')
    expect(wrapper.text()).toContain('Noah Hoffmann')
  })

  it('zeigt Fehlermeldung bei Ladefehler und erlaubt erneutes Laden', async () => {
    const spy = vi.spyOn(studentsApi, 'getStudentStats').mockRejectedValueOnce(new Error('Down'))
    const wrapper = mountView(HomeView)
    await flushPromises()
    expect(wrapper.text()).toContain('Down')

    spy.mockRestore()
    await wrapper.find('.error-row button').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="total"]').text()).toBe('18')
  })
})

describe('StatsView', () => {
  it('zeigt Schüler pro Klasse, Status-Tabelle und WebAssembly-Prognose', async () => {
    const wrapper = mountView(StatsView)
    await flushPromises()

    expect(wrapper.findAll('[data-test="class-row"]').length).toBeGreaterThan(0)
    expect(wrapper.findAll('[data-test="status-row"]')).toHaveLength(4)
    expect(wrapper.get('[data-test="wasm-engine"]').text()).toContain('WebAssembly')
    expect(wrapper.get('[data-test="forecast-p95"]').text()).toContain('Schüler/Tag')

    await wrapper.find('#sim-runs').setValue('1000')
    await wrapper.find('#sim-days').setValue('5')
    await wrapper.find('.sim-controls').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('5.000 simulierte Schultage')
  })

  it('zeigt Fehlerzustand wenn Statistik nicht geladen werden kann und erlaubt Retry', async () => {
    const spy = vi.spyOn(studentsApi, 'getStudentStats').mockRejectedValueOnce(new Error('Fehler'))
    const wrapper = mountView(StatsView)
    await flushPromises()
    expect(wrapper.text()).toContain('Fehler')

    spy.mockRestore()
    await wrapper.find('.error-row button').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="wasm-engine"]').text()).toContain('WebAssembly')
  })
})

describe('AboutView', () => {
  it('zeigt den API-Status als online und erkennt offline-Fehler', async () => {
    const wrapper = mountView(AboutView)
    await flushPromises()
    expect(wrapper.get('[data-test="api-status"]').text()).toBe('online')

    vi.spyOn(studentsApi, 'listStudents').mockRejectedValueOnce(new Error('Offline'))
    await wrapper.find('.status-head button').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="api-status"]').text()).toBe('offline')
  })
})

describe('ImprintView & NotFoundView', () => {
  it('rendert das Impressum und die 404-Seite', () => {
    const imprint = mountView(ImprintView)
    expect(imprint.find('h1').text()).toBe('Impressum')

    const notFound = mountView(NotFoundView)
    expect(notFound.find('h1').text()).toBe('404 – Seite nicht gefunden')
  })
})
