import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { addClassStudent, createClass, listClasses, listClassStudents } from '../../api/classes'
import {
  createLesson,
  deleteLesson,
  getLesson,
  listLessons,
  setAttendance,
  updateLesson,
} from '../../api/lessons'
import { clearSession } from '../../stores/auth'
import { toasts } from '../../stores/toast'

vi.mock('../../api/classes')
vi.mock('../../api/lessons')

const { default: ClassesView } = await import('../ClassesView.vue')
const { default: ClassbookView } = await import('../ClassbookView.vue')

const RouterLink = { props: ['to'], template: '<a :href="to"><slot /></a>' }
const mountView = (view) => mount(view, { global: { stubs: { RouterLink } } })

const classes = [
  { id: 10, name: '10a', studentCount: 2 },
  { id: 3, name: '7c', studentCount: 0 },
]
const pupils = [
  { id: 2, name: 'Emilia Richter', class: '10a', birthdate: '2010-07-01', status: 'anwesend' },
  { id: 19, name: 'Hans Meyer', class: '10a', birthdate: '2010-09-09', status: 'krank' },
]

beforeEach(() => {
  localStorage.clear()
  clearSession()
  toasts.value = []
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 20, 12, 0))
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  vi.mocked(listClasses).mockResolvedValue(classes)
  vi.mocked(listClassStudents).mockResolvedValue({ items: pupils, total: 2 })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('ClassesView', () => {
  it('listet Klassen und zeigt nach Auswahl die Schüler', async () => {
    const wrapper = mountView(ClassesView)
    await flushPromises()
    expect(wrapper.findAll('[data-test="class-btn"]')).toHaveLength(2)
    expect(wrapper.find('#class-name').exists()).toBe(true)

    await wrapper.findAll('[data-test="class-btn"]')[0].trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-test="class-student"]')).toHaveLength(2)
    expect(wrapper.text()).toContain('Hans Meyer')
  })

  it('legt Klassen und Schüler an und zeigt Fehler', async () => {
    vi.mocked(createClass).mockResolvedValue({ id: 11, name: '8d', studentCount: 0 })
    vi.mocked(listClasses).mockResolvedValue([...classes, { id: 11, name: '8d', studentCount: 0 }])
    vi.mocked(addClassStudent).mockResolvedValue({ name: 'Neu Hinzu' })
    const wrapper = mountView(ClassesView)
    await flushPromises()

    await wrapper.get('#class-name').setValue('Klasse')
    await wrapper.get('.inline-form').trigger('submit')
    expect(createClass).not.toHaveBeenCalled()
    expect(wrapper.get('.inline-form [role="alert"]').text()).toContain('Jahrgang')

    await wrapper.get('#class-name').setValue('8d')
    await wrapper.get('.inline-form').trigger('submit')
    await flushPromises()
    expect(createClass).toHaveBeenCalledWith('8d')
    expect(toasts.value.at(-1).message).toBe('Klasse 8d wurde angelegt.')

    await wrapper.get('.student-form').trigger('submit')
    expect(wrapper.get('.student-form [role="alert"]').text()).toContain('Name')
    await wrapper.get('#cs-name').setValue('Neu Hinzu')
    await wrapper.get('#cs-birthdate').setValue('2099-01-01')
    await wrapper.get('.student-form').trigger('submit')
    expect(wrapper.get('.student-form [role="alert"]').text()).toContain('Zukunft')
    await wrapper.get('#cs-birthdate').setValue('2012-02-02')
    await wrapper.get('#cs-email').setValue('kaputt')
    await wrapper.get('.student-form').trigger('submit')
    expect(wrapper.get('.student-form [role="alert"]').text()).toContain('E-Mail')
    await wrapper.get('#cs-email').setValue('neu@schule.de')
    await wrapper.get('.student-form').trigger('submit')
    await flushPromises()
    expect(addClassStudent).toHaveBeenCalledWith(11, {
      name: 'Neu Hinzu',
      birthdate: '2012-02-02',
      email: 'neu@schule.de',
    })
  })
})

describe('ClassbookView', () => {
  const lesson = {
    id: 1,
    classId: 10,
    className: '10a',
    teacher: 'Max',
    subject: 'Mathematik',
    date: '2026-12-11',
    period: 1,
    topic: 'Funktionen',
    homework: '',
  }

  beforeEach(() => {
    vi.mocked(listLessons).mockResolvedValue([lesson])
    vi.mocked(getLesson).mockResolvedValue({
      ...lesson,
      attendance: [
        { studentId: 2, studentName: 'Emilia Richter', status: null, note: '' },
        { studentId: 19, studentName: 'Hans Meyer', status: 'krank', note: 'Grippe' },
      ],
    })
    vi.mocked(setAttendance).mockResolvedValue({})
    vi.mocked(createLesson).mockResolvedValue({})
    vi.mocked(updateLesson).mockResolvedValue({})
  })

  it('zeigt die Stunden der ersten Klasse und filtert nach Datum', async () => {
    const wrapper = mountView(ClassbookView)
    await flushPromises()
    expect(listLessons).toHaveBeenLastCalledWith({ classId: 10, date: '' })
    expect(wrapper.findAll('[data-test="lesson-row"]')).toHaveLength(1)
    expect(wrapper.find('#lesson-form').exists()).toBe(true)

    vi.mocked(listLessons).mockResolvedValue([])
    await wrapper.get('#cb-date').setValue('2020-01-01')
    await flushPromises()
    expect(wrapper.get('[data-test="no-lessons"]').text()).toContain('01.01.2020')
  })

  it('erfasst Anwesenheit als Lehrkraft', async () => {
    const wrapper = mountView(ClassbookView)
    await flushPromises()
    await wrapper.get('[data-test="attendance-btn"]').trigger('click')
    await flushPromises()

    const [emilia, hans] = wrapper.findAll('[data-test="attendance-row"]')
    await emilia.get('button').trigger('click') // ohne Status: nicht gespeichert
    expect(setAttendance).not.toHaveBeenCalled()
    await hans.get('select').setValue('entschuldigt')
    await hans.get('button').trigger('click')
    await flushPromises()
    expect(setAttendance).toHaveBeenCalledWith(1, {
      studentId: 19,
      status: 'entschuldigt',
      note: 'Grippe',
    })
    expect(toasts.value.at(-1).message).toBe('Hans Meyer: entschuldigt')
  })

  it('erstellt und bearbeitet Einträge mit Validierung', async () => {
    const wrapper = mountView(ClassbookView)
    await flushPromises()

    await wrapper.get('#lesson-form').trigger('submit')
    expect(wrapper.get('#lesson-form [role="alert"]').text()).toContain('Fach')
    await wrapper.get('#ls-subject').setValue('Physik')
    await wrapper.get('#ls-period').setValue('11')
    await wrapper.get('#ls-topic').setValue('Optik')
    await wrapper.get('#lesson-form').trigger('submit')
    expect(wrapper.get('#lesson-form [role="alert"]').text()).toContain('Stunde')

    await wrapper.get('#ls-period').setValue('3')
    await wrapper.get('#lesson-form').trigger('submit')
    await flushPromises()
    expect(createLesson).toHaveBeenCalledWith({
      classId: 10,
      subject: 'Physik',
      date: '2026-12-20',
      period: 3,
      topic: 'Optik',
      homework: '',
    })

    await wrapper
      .findAll('[data-test="lesson-row"] button')
      .find((b) => b.text() === 'Bearbeiten')
      .trigger('click')
    expect(wrapper.get('#lesson-form-heading').text()).toBe('Eintrag bearbeiten')
    await wrapper.get('#ls-topic').setValue('Linsen')
    await wrapper.get('#lesson-form').trigger('submit')
    await flushPromises()
    expect(updateLesson).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ subject: 'Mathematik', topic: 'Linsen' }),
    )
  })

  it('löscht einen Eintrag nur nach Bestätigung', async () => {
    const wrapper = mountView(ClassbookView)
    await flushPromises()
    const remove = () => wrapper.get('[data-test="lesson-delete"]').trigger('click')

    vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    await remove()
    expect(deleteLesson).not.toHaveBeenCalled()

    vi.mocked(deleteLesson).mockResolvedValue(null)
    await remove()
    await flushPromises()
    expect(deleteLesson).toHaveBeenCalledWith(1)
    expect(toasts.value.at(-1).message).toBe('Eintrag wurde gelöscht.')
  })
})
