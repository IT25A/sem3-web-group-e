import { afterEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import StudentDetailView from '../StudentDetailView.vue'
import * as studentsApi from '../../api/students'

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

afterEach(() => vi.restoreAllMocks())

describe('StudentDetailView', () => {
  it('lädt und zeigt Stammdaten sowie vorhandene Einträge', async () => {
    const { wrapper } = await mountAt('/students/1')
    expect(wrapper.find('h1').text()).toBe('Lukas Bergmann')
    expect(wrapper.text()).toContain('7c')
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

  it('verhindert das Absenden bei zu kurzem Eintragstext', async () => {
    const spy = vi.spyOn(studentsApi, 'addStudentEntry')
    const { wrapper } = await mountAt('/students/1')

    await wrapper.find('#entry-note').setValue('A')
    await wrapper.find('.entry-form').trigger('submit')
    await flushPromises()

    expect(spy).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Eintragstext muss mindestens 2 Zeichen lang sein.')
  })

  it('zeigt Fehlerzustand bei unbekannter Schüler-ID', async () => {
    const { wrapper } = await mountAt('/students/9999')
    expect(wrapper.text()).toContain('Schüler konnte nicht geladen werden.')
  })
})
