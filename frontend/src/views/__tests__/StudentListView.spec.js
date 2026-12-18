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

  it('filtert nach Name, Klasse und Anwesenheit und setzt Filter zurück', async () => {
    const wrapper = mountView()
    await flushPromises()

    await wrapper.find('input').setValue('richter')
    await flushPromises()
    expect(wrapper.text()).toContain('Emilia Richter')
    expect(wrapper.text()).not.toContain('Lukas Bergmann')

    await wrapper.find('#filter-name').setValue('')
    await wrapper.find('#filter-class').setValue('10a')
    await flushPromises()
    expect(wrapper.text()).toContain('Emilia Richter')
    expect(wrapper.text()).toContain('Anna Müller')
    expect(wrapper.text()).not.toContain('Lukas Bergmann')

    await wrapper.find('#filter-class').setValue('')
    await wrapper.find('#filter-status').setValue('unentschuldigt')
    await flushPromises()
    expect(wrapper.text()).toContain('Sophie Becker')
    expect(wrapper.text()).not.toContain('Emilia Richter')

    await wrapper.find('.filters button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Lukas Bergmann')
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

  it('shows error and retries loading, and handles delete error and last-item pagination', async () => {
    const listSpy = vi
      .spyOn(studentsApi, 'listStudents')
      .mockRejectedValueOnce(new Error('API down'))
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('API down')

    listSpy.mockRestore()
    await wrapper.find('.error-row button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Lukas Bergmann')

    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(studentsApi, 'deleteStudent').mockRejectedValueOnce(new Error('Delete blocked'))
    await wrapper.find('tbody button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Delete blocked')
  })

  it('wechselt auf die vorherige Seite, wenn das letzte Element einer Seite gelöscht wird', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(studentsApi, 'deleteStudent').mockResolvedValue(null)
    const origList = studentsApi.listStudents
    vi.spyOn(studentsApi, 'listStudents').mockImplementation(async (params) => {
      if (params?.page === 4) {
        return {
          items: [{ id: 16, name: 'Einzelner Schüler', class: '8c', status: 'anwesend' }],
          page: 4,
          limit: 5,
          total: 16,
          totalPages: 4,
        }
      }
      return origList(params)
    })

    const wrapper = mountView()
    await flushPromises()

    const nextBtn = wrapper.findAll('.pager button')[1]
    await nextBtn.trigger('click')
    await flushPromises()
    await nextBtn.trigger('click')
    await flushPromises()
    await nextBtn.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Seite 4 / 4')
    expect(wrapper.text()).toContain('Einzelner Schüler')

    await wrapper.find('tbody button').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Seite 3 /')
  })
})
