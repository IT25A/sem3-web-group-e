import { afterEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import AboutView from '../AboutView.vue'
import ImprintView from '../ImprintView.vue'
import NotFoundView from '../NotFoundView.vue'
import * as healthApi from '../../api/health'

const RouterLinkStub = { template: '<a><slot /></a>' }
const mountView = (component) =>
  mount(component, { global: { stubs: { RouterLink: RouterLinkStub } } })

afterEach(() => vi.restoreAllMocks())

describe('AboutView', () => {
  it('zeigt den API-Status als online und erkennt offline-Fehler', async () => {
    vi.spyOn(healthApi, 'getApiHealth').mockResolvedValueOnce({ status: 'ok' })
    const wrapper = mountView(AboutView)
    await flushPromises()
    expect(wrapper.get('[data-test="api-status"]').text()).toBe('online')

    vi.spyOn(healthApi, 'getApiHealth').mockRejectedValueOnce(new Error('Offline'))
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
