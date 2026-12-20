import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import StudentListView from '../StudentListView.vue'
import * as classesApi from '../../api/classes'
import * as studentsApi from '../../api/students'

const RouterLinkStub = { template: '<a><slot /></a>' }
const mountView = () =>
  mount(StudentListView, { global: { stubs: { RouterLink: RouterLinkStub } } })

const NAMES = ['Lukas Bergmann', 'Emilia Richter', 'Anna Müller', 'Sophie Becker', 'Paul Zimmer']
const STUDENTS = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  name: i < NAMES.length ? NAMES[i] : `Schüler ${i + 1}`,
  class: i === 1 || i === 2 ? '10a' : '7c',
  status: i === 3 ? 'unentschuldigt' : 'anwesend',
}))

/** Fake-API: filtert und paginiert die Beispielschüler wie das Backend. */
function fakeList({ page = 1, limit = 5, name = '', class: cls = '', status = '' }) {
  const rows = STUDENTS.filter(
    (s) =>
      s.name.toLowerCase().includes(name.toLowerCase()) &&
      (!cls || s.class === cls) &&
      (!status || s.status === status),
  )
  const items = rows.slice((page - 1) * limit, page * limit)
  return { items, page, limit, total: rows.length, totalPages: Math.ceil(rows.length / limit) }
}

let listSpy
beforeEach(() => {
  listSpy = vi.spyOn(studentsApi, 'listStudents').mockImplementation(async (p) => fakeList(p))
  vi.spyOn(classesApi, 'listClasses').mockResolvedValue([
    { id: 1, name: '7c', studentCount: 2 },
    { id: 2, name: '10a', studentCount: 2 },
    { id: 3, name: '7d', studentCount: 0 },
  ])
})
afterEach(() => vi.restoreAllMocks())

describe('StudentListView', () => {
  it('zeigt die Schüler aus der API', async () => {
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('Lukas Bergmann')
    expect(wrapper.text()).toContain('Seite 1 / 3')
    const classOptions = wrapper.findAll('#filter-class option').map((o) => o.text())
    expect(classOptions).toContain('7d')
  })

  it('filtert nach Name, Klasse und Status und setzt Filter zurück', async () => {
    const wrapper = mountView()
    await flushPromises()

    await wrapper.find('#filter-name').setValue('richter')
    await flushPromises()
    expect(wrapper.text()).toContain('Emilia Richter')
    expect(wrapper.text()).not.toContain('Lukas Bergmann')

    await wrapper.find('#filter-name').setValue('')
    await wrapper.find('#filter-class').setValue('10a')
    await flushPromises()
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

    const buttons = wrapper.findAll('.pager button')
    await buttons[1].trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Seite 2 / 3')
    expect(wrapper.text()).toContain('Schüler 6')

    await buttons[0].trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Seite 1 / 3')
  })

  it('löscht einen Schüler nur nach Bestätigung', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const deleteSpy = vi.spyOn(studentsApi, 'deleteStudent').mockResolvedValue(null)
    const wrapper = mountView()
    await flushPromises()

    await wrapper.find('tbody button').trigger('click')
    expect(deleteSpy).not.toHaveBeenCalled()

    confirmSpy.mockReturnValue(true)
    await wrapper.find('tbody button').trigger('click')
    await flushPromises()
    expect(deleteSpy).toHaveBeenCalledWith(1)
  })

  it('zeigt Ladefehler mit erneutem Laden und Löschfehler', async () => {
    listSpy.mockRejectedValueOnce(new Error('API down'))
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('API down')

    await wrapper.find('.error-row button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Lukas Bergmann')

    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(studentsApi, 'deleteStudent').mockRejectedValueOnce(new Error('Delete blocked'))
    await wrapper.find('tbody button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Delete blocked')
  })
})
