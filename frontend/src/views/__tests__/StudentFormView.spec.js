import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import StudentFormView from '../StudentFormView.vue'
import * as classesApi from '../../api/classes'
import * as studentsApi from '../../api/students'
import { mockGetStudent } from '../../test/fixtures'

async function mountAt(path) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/students', component: { template: '<div />' } },
      { path: '/students/new', component: StudentFormView },
      { path: '/students/:id/edit', component: StudentFormView },
    ],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(StudentFormView, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

beforeEach(() => {
  mockGetStudent()
  vi.spyOn(classesApi, 'listClasses').mockResolvedValue([
    { id: 1, name: '7c', studentCount: 2 },
    { id: 2, name: '10a', studentCount: 2 },
    { id: 3, name: '7d', studentCount: 0 },
  ])
})
afterEach(() => vi.restoreAllMocks())

describe('StudentFormView', () => {
  it('zeigt alle 5 Felder und legt beim Submit einen Schüler an', async () => {
    const createSpy = vi.spyOn(studentsApi, 'createStudent').mockResolvedValue({ id: 99 })
    const { wrapper, router } = await mountAt('/students/new')

    expect(wrapper.find('h1').text()).toBe('Schüler anlegen')
    expect(wrapper.find('#student-name').exists()).toBe(true)
    expect(wrapper.find('#student-class').exists()).toBe(true)
    expect(wrapper.find('#student-birthdate').exists()).toBe(true)
    expect(wrapper.find('#student-email').exists()).toBe(true)
    expect(wrapper.find('#student-status').exists()).toBe(true)
    const classOptions = wrapper.findAll('#student-class option').map((o) => o.text())
    expect(classOptions).toContain('7d')

    await wrapper.find('#student-name').setValue('Lisa Test')
    await wrapper.find('#student-class').setValue('10a')
    await wrapper.find('#student-birthdate').setValue('2010-05-10')
    await wrapper.find('#student-email').setValue('lisa@schule.de')
    await wrapper.find('#student-status').setValue('anwesend')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(createSpy).toHaveBeenCalledWith({
      name: 'Lisa Test',
      class: '10a',
      birthdate: '2010-05-10',
      email: 'lisa@schule.de',
      status: 'anwesend',
    })
    expect(router.currentRoute.value.path).toBe('/students')
  })

  it('validiert Name, Geburtsdatum (inkl. Zukunft) und E-Mail', async () => {
    const createSpy = vi.spyOn(studentsApi, 'createStudent')
    const { wrapper } = await mountAt('/students/new')

    await wrapper.find('#student-name').setValue('A')
    await wrapper.find('#student-birthdate').setValue('2010-05-10')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(createSpy).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Name muss mindestens 2 Zeichen lang sein.')

    await wrapper.find('#student-name').setValue('Lisa Test')
    await wrapper.find('#student-birthdate').setValue('2099-01-01')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Geburtsdatum darf nicht in der Zukunft liegen.')

    await wrapper.find('#student-birthdate').setValue('2010-05-10')
    await wrapper.find('#student-email').setValue('ungueltig')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Bitte eine gültige E-Mail-Adresse angeben.')
  })

  it('lädt Daten im Bearbeiten-Modus und aktualisiert beim Submit', async () => {
    const updateSpy = vi.spyOn(studentsApi, 'updateStudent').mockResolvedValue({ id: 1 })
    const { wrapper, router } = await mountAt('/students/1/edit')

    expect(wrapper.find('h1').text()).toBe('Schüler bearbeiten')
    expect(wrapper.find('#student-name').element.value).toBe('Lukas Bergmann')

    await wrapper.find('#student-name').setValue('Lukas Bergmann Neu')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(updateSpy).toHaveBeenCalledWith(1, {
      name: 'Lukas Bergmann Neu',
      class: '7c',
      birthdate: '2013-03-12',
      email: 'lukas.bergmann@schule.de',
      status: 'anwesend',
    })
    expect(router.currentRoute.value.path).toBe('/students')
  })

  it('zeigt Fehlerzustand wenn Schüler zum Bearbeiten nicht existiert und bei Speicherfehler', async () => {
    const { wrapper, router } = await mountAt('/students/9999/edit')
    expect(wrapper.text()).toContain('Schüler konnte nicht geladen werden.')

    await router.push('/students/new')
    await flushPromises()
    expect(wrapper.find('h1').text()).toBe('Schüler anlegen')
    expect(wrapper.find('#student-name').element.value).toBe('')

    vi.spyOn(studentsApi, 'createStudent').mockRejectedValueOnce(new Error('Speicherfehler'))
    await wrapper.find('#student-name').setValue('Lisa Test')
    await wrapper.find('#student-birthdate').setValue('2010-05-10')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Speicherfehler')
  })
})
