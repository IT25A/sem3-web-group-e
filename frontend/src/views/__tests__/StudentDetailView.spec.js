import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import StudentDetailView from '../StudentDetailView.vue'
import * as studentsApi from '../../api/students'
import { LUKAS, mockGetStudent } from '../../test/fixtures'

async function mountAt(path) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/students', component: { template: '<div />' } },
      { path: '/students/:id', component: StudentDetailView },
      { path: '/students/:id/edit', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(StudentDetailView, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

beforeEach(() => {
  mockGetStudent()
})
afterEach(() => vi.restoreAllMocks())

describe('StudentDetailView', () => {
  it('zeigt Fehltage aus dem Klassenbuch, sofern die API sie liefert', async () => {
    studentsApi.getStudent.mockResolvedValue({
      ...LUKAS,
      absences: [
        { date: '2026-12-11', period: 1, subject: 'Mathematik', status: 'krank', note: 'Grippe' },
        { date: '2026-12-11', period: 2, subject: 'Deutsch', status: 'krank', note: '' },
      ],
    })
    const { wrapper } = await mountAt('/students/1')
    const rows = wrapper.findAll('[data-test="absence-row"]')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('11.12.2026')
    expect(rows[0].text()).toContain('Grippe')
    expect(rows[1].text()).toContain('–')

    studentsApi.getStudent.mockResolvedValue(LUKAS)
    const { wrapper: plain } = await mountAt('/students/1')
    expect(plain.find('[data-test="absence-row"]').exists()).toBe(false)
  })

  it('lädt und zeigt Stammdaten im deutschen Datumsformat sowie vorhandene Einträge', async () => {
    const { wrapper } = await mountAt('/students/1')
    expect(wrapper.find('h1').text()).toBe('Lukas Bergmann')
    expect(wrapper.text()).toContain('7c')
    expect(wrapper.text()).toContain('12.03.2013')
    expect(wrapper.text()).toContain('lukas.bergmann@schule.de')
    expect(wrapper.text()).toContain('Referat sehr gut gehalten')
  })

  it('legt einen neuen Schüler-Eintrag an und zeigt ihn an', async () => {
    const spy = vi.spyOn(studentsApi, 'addStudentEntry').mockResolvedValue({
      id: 99,
      type: 'Note',
      date: '2026-12-15',
      note: 'Mündlich 1',
    })
    const { wrapper } = await mountAt('/students/1')

    await wrapper.find('#entry-type').setValue('Note')
    await wrapper.find('#entry-date').setValue('2026-12-15')
    await wrapper.find('#entry-note').setValue('Mündlich 1')
    await wrapper.find('.entry-form').trigger('submit')
    await flushPromises()

    expect(spy).toHaveBeenCalledWith(1, {
      type: 'Note',
      date: '2026-12-15',
      note: 'Mündlich 1',
    })
    expect(wrapper.text()).toContain('Mündlich 1')
    expect(wrapper.find('#entry-note').element.value).toBe('')
  })

  it('validiert Datum und Eintragstext und behandelt Speicherfehler', async () => {
    const spy = vi.spyOn(studentsApi, 'addStudentEntry').mockRejectedValueOnce(new Error('Fail'))
    const { wrapper } = await mountAt('/students/1')

    await wrapper.find('#entry-date').setValue('')
    await wrapper.find('.entry-form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Bitte ein Datum angeben.')

    await wrapper.find('#entry-date').setValue('2026-12-15')
    await wrapper.find('#entry-note').setValue('A')
    await wrapper.find('.entry-form').trigger('submit')
    await flushPromises()
    expect(spy).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Eintragstext muss mindestens 2 Zeichen lang sein.')

    await wrapper.find('#entry-note').setValue('Gültiger Eintrag')
    await wrapper.find('.entry-form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Fail')
  })

  it('löscht Schüler nach Bestätigung und zeigt Fehler bei Löschfehler', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const delSpy = vi
      .spyOn(studentsApi, 'deleteStudent')
      .mockRejectedValueOnce(new Error('Delete Error'))
      .mockResolvedValueOnce(null)
    const { wrapper, router } = await mountAt('/students/1')

    await wrapper.find('.actions button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Delete Error')

    await wrapper.find('.actions button').trigger('click')
    await flushPromises()
    expect(delSpy).toHaveBeenCalledWith(1)
    expect(router.currentRoute.value.path).toBe('/students')
  })

  it('zeigt Fehlerzustand bei unbekannter Schüler-ID und setzt Formular bei ID-Wechsel zurück', async () => {
    const { wrapper, router } = await mountAt('/students/1')
    await wrapper.find('#entry-note').setValue('Nicht abgesendet')

    await router.push('/students/2')
    await flushPromises()
    expect(wrapper.find('h1').text()).toBe('Emilia Richter')
    expect(wrapper.find('#entry-note').element.value).toBe('')

    await router.push('/students/9999')
    await flushPromises()
    expect(wrapper.text()).toContain('Schüler konnte nicht geladen werden.')
  })
})
