import { afterEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import StudentListView from '../StudentListView.vue'
import * as studentsApi from '../../api/students'

const RouterLinkStub = { template: '<a><slot /></a>' }
const mountView = () =>
  mount(StudentListView, { global: { stubs: { RouterLink: RouterLinkStub } } })

afterEach(() => vi.restoreAllMocks())

describe('StudentListView', () => {
  it('zeigt die Schüler aus der API', async () => {
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('Lukas Bergmann')
  })

  it('filtert nach Name, Klasse und Anwesenheit', async () => {
    const wrapper = mountView()
    await flushPromises()

    await wrapper.find('input').setValue('richter')
    await flushPromises()
    expect(wrapper.text()).toContain('Emilia Richter')
    expect(wrapper.text()).not.toContain('Lukas Bergmann')

    await wrapper.find('input').setValue('')
    await wrapper.find('select[aria-label="Klasse"]').setValue('10a')
    await flushPromises()
    expect(wrapper.text()).toContain('Emilia Richter')
    expect(wrapper.text()).toContain('Anna Müller')
    expect(wrapper.text()).not.toContain('Lukas Bergmann')

    await wrapper.find('select[aria-label="Klasse"]').setValue('')
    await wrapper.find('select[aria-label="Anwesenheit"]').setValue('unentschuldigt')
    await flushPromises()
    expect(wrapper.text()).toContain('Sophie Becker')
    expect(wrapper.text()).not.toContain('Emilia Richter')
  })

  it('blättert zwischen den Seiten (Pagination)', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('Seite 1 / 4')
    expect(wrapper.text()).toContain('Lukas Bergmann')

    const buttons = wrapper.findAll('.pager button')
    await buttons[1].trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Seite 2 / 4')
    expect(wrapper.text()).toContain('Paul Zimmermann')

    await buttons[0].trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Seite 1 / 4')
  })

  it('löscht einen Schüler nach Bestätigung', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const deleteSpy = vi.spyOn(studentsApi, 'deleteStudent').mockResolvedValue(null)

    const wrapper = mountView()
    await flushPromises()

    await wrapper.find('tbody button').trigger('click')
    await flushPromises()

    expect(deleteSpy).toHaveBeenCalledWith(1)
  })

  it('bricht Löschen ab, wenn Bestätigung verneint wird', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const deleteSpy = vi.spyOn(studentsApi, 'deleteStudent')

    const wrapper = mountView()
    await flushPromises()

    await wrapper.find('tbody button').trigger('click')
    await flushPromises()

    expect(deleteSpy).not.toHaveBeenCalled()
  })
})
