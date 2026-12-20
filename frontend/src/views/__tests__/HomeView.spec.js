import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createAppointment, deleteAppointment, getCalendar } from '../../api/calendar'
import { listClasses, listClassStudents } from '../../api/classes'
import { clearSession, setSession } from '../../stores/auth'
import { toasts } from '../../stores/toast'

enableAutoUnmount(afterEach)

vi.mock('../../api/calendar')
vi.mock('../../api/classes')

const { default: HomeView } = await import('../HomeView.vue')

const RouterLink = { props: ['to'], template: '<a :href="to"><slot /></a>' }
const mountHome = () => mount(HomeView, { global: { stubs: { RouterLink } } })
const login = (role) =>
  setSession({ user: { name: 'Test', email: 't@schule.de', subject: '', role }, token: 't' })

const base = {
  startTime: '',
  endTime: '',
  note: '',
  className: '10a',
  studentId: 19,
  studentName: 'Hans Meyer',
  appointmentId: null,
}
const sick = {
  ...base,
  id: 'absence-19-2026-12-11',
  type: 'absence',
  kind: 'Fehlzeit',
  date: '2026-12-11',
  title: 'Hans Meyer: krank (Std. 1, 2)',
  status: 'krank',
}
const meeting = {
  ...base,
  id: 'appointment-4',
  type: 'appointment',
  kind: 'Elternsprechtag',
  date: '2026-12-22',
  startTime: '16:00',
  endTime: '16:20',
  title: 'Elternsprechtag Hans',
  status: null,
  appointmentId: 4,
}

beforeEach(() => {
  localStorage.clear()
  clearSession()
  toasts.value = []
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 20, 12, 0))
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  vi.mocked(listClasses).mockResolvedValue([{ id: 10, name: '10a', studentCount: 2 }])
  vi.mocked(listClassStudents).mockResolvedValue({
    items: [{ id: 19, name: 'Hans Meyer' }],
    total: 1,
  })
  vi.mocked(getCalendar).mockResolvedValue({ events: [sick, meeting] })
  vi.mocked(createAppointment).mockResolvedValue({})
  vi.mocked(deleteAppointment).mockResolvedValue(null)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('HomeView (Kalender als Startseite)', () => {
  it('zeigt Gästen nur die Anmelde-Aufforderung', () => {
    const wrapper = mountHome()
    expect(wrapper.text()).toContain('nach der Anmeldung')
    expect(getCalendar).not.toHaveBeenCalled()
  })

  it('lädt den sichtbaren Monat und zeigt Kennzahlen, Chips und Tagesliste', async () => {
    login('Lehrer')
    const wrapper = mountHome()
    await flushPromises()

    expect(getCalendar).toHaveBeenLastCalledWith({
      classId: '',
      studentId: '',
      from: '2026-11-30',
      to: '2027-01-03',
    })
    expect(wrapper.get('[data-test="cal-month"]').text()).toBe('Dezember 2026')
    expect(wrapper.get('[data-test="sum-sick"]').text()).toContain('1')
    expect(wrapper.get('[data-test="sum-meeting"]').text()).toContain('1')
    expect(wrapper.get('[data-date="2026-12-11"]').text()).toContain('Krank · Hans')

    await wrapper.get('[data-date="2026-12-22"]').trigger('click')
    expect(wrapper.get('[data-test="day-entry"]').text()).toContain('Elternsprechtag Hans')
    expect(wrapper.get('[data-test="day-entry"]').text()).toContain('16:00–16:20 Uhr')
  })

  it('wechselt den Monat per Button und Tastatur und lädt neu', async () => {
    login('Lehrer')
    const wrapper = mountHome()
    await flushPromises()

    await wrapper.get('[data-test="cal-next"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="cal-month"]').text()).toBe('Januar 2027')
    expect(getCalendar).toHaveBeenCalledTimes(2)

    await wrapper.get('[data-test="cal-today"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="cal-month"]').text()).toBe('Dezember 2026')

    await wrapper.get('[data-date="2026-12-31"]').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(wrapper.get('[data-test="cal-month"]').text()).toBe('Januar 2027')
    expect(wrapper.get('[data-test="selected-date-heading"]').text()).toContain('01.01.2027')
  })

  it('filtert per Kennzahl-Pill und nach Klasse/Schüler', async () => {
    login('Lehrer')
    const wrapper = mountHome()
    await flushPromises()

    await wrapper.get('[data-test="sum-meeting"]').trigger('click')
    expect(wrapper.find('[data-date="2026-12-11"] .event-chip').exists()).toBe(false)
    expect(wrapper.get('[data-date="2026-12-22"]').text()).toContain('Elternsprechtag Hans')
    await wrapper.get('[data-test="cal-reset-filters"]').trigger('click')
    expect(wrapper.get('[data-date="2026-12-11"]').text()).toContain('Krank')

    await wrapper.get('#cal-filter-class').setValue(10)
    await flushPromises()
    expect(listClassStudents).toHaveBeenCalledWith(10, { limit: 100 })
    await wrapper.get('#cal-filter-student').setValue(19)
    await flushPromises()
    expect(getCalendar).toHaveBeenLastCalledWith(
      expect.objectContaining({ classId: 10, studentId: 19 }),
    )
  })

  it('legt Termine an (mit Schüler = Elternsprechtag, ohne = Klassentermin) und löscht sie', async () => {
    login('Lehrer')
    const wrapper = mountHome()
    await flushPromises()

    await wrapper.get('.calendar-form').trigger('submit')
    expect(wrapper.get('.calendar-form [role="alert"]').text()).toContain('Titel')

    await wrapper.get('#cal-student').setValue(19)
    await wrapper.get('#cal-title').setValue('Gespräch')
    await wrapper.get('#cal-start').setValue('15:00')
    await wrapper.get('.calendar-form').trigger('submit')
    await flushPromises()
    expect(createAppointment).toHaveBeenLastCalledWith({
      classId: 10,
      studentId: 19,
      date: '2026-12-20',
      startTime: '15:00',
      endTime: '',
      title: 'Gespräch',
      note: '',
    })
    expect(toasts.value.at(-1).message).toBe('Termin wurde angelegt.')

    await wrapper.get('#cal-title').setValue('Ausflug')
    await wrapper.get('.calendar-form').trigger('submit')
    await flushPromises()
    expect(createAppointment).toHaveBeenLastCalledWith(
      expect.objectContaining({ studentId: null, title: 'Ausflug' }),
    )

    await wrapper.get('[data-date="2026-12-22"]').trigger('click')
    await wrapper.get('[data-test="delete-entry"]').trigger('click')
    await flushPromises()
    expect(deleteAppointment).toHaveBeenCalledWith(4)
  })

  it('zeigt Serverfehler und erlaubt erneutes Laden', async () => {
    login('Lehrer')
    vi.mocked(getCalendar).mockRejectedValueOnce(new Error('Offline'))
    const wrapper = mountHome()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Offline')

    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('zeigt Schülern weder Filter noch Formular, Sekretariat nur Filter', async () => {
    login('Schueler')
    const pupilView = mountHome()
    await flushPromises()
    expect(pupilView.find('#cal-filter-class').exists()).toBe(false)
    expect(pupilView.find('.calendar-form').exists()).toBe(false)
    expect(listClasses).not.toHaveBeenCalled()
    pupilView.unmount()

    login('Sekretariat')
    const office = mountHome()
    await flushPromises()
    expect(office.find('#cal-filter-class').exists()).toBe(true)
    expect(office.find('.calendar-form').exists()).toBe(false)
  })
})
