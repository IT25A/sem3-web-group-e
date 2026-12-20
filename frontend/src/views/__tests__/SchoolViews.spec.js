import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createAppointment, deleteAppointment, getCalendar } from '../../api/calendar'
import { addClassStudent, createClass, listClasses, listClassStudents } from '../../api/classes'
import {
  createLesson,
  getLesson,
  listLessons,
  setAttendance,
  updateLesson,
} from '../../api/lessons'
import { clearSession, setSession } from '../../stores/auth'
import { currentTheme } from '../../stores/theme'
import { toasts } from '../../stores/toast'

const calendarStub = vi.hoisted(() => ({ instance: null }))

// Die Bibliothek selbst (DOM-Rendering) wird im Browser geprüft; hier zählt unsere Anbindung.
vi.mock('vanilla-calendar-pro', () => ({
  Calendar: class {
    constructor(el, options) {
      this.options = options
      this.context = { selectedMonth: 11, selectedYear: 2026, selectedDates: [] }
      this.destroyed = false
      this.themes = []
      calendarStub.instance = this
    }
    init() {}
    destroy() {
      this.destroyed = true
    }
    set(options) {
      this.themes.push(options.selectedTheme)
    }
  },
}))
vi.mock('vanilla-calendar-pro/styles/index.css', () => ({}))
vi.mock('../../api/calendar')
vi.mock('../../api/classes')
vi.mock('../../api/lessons')

const { default: CalendarView } = await import('../CalendarView.vue')
const { default: ClassesView } = await import('../ClassesView.vue')
const { default: ClassbookView } = await import('../ClassbookView.vue')

const RouterLink = { props: ['to'], template: '<a :href="to"><slot /></a>' }
const mountView = (view) => mount(view, { global: { stubs: { RouterLink } } })
const login = (role) =>
  setSession({ user: { name: 'Test', email: 't@schule.de', subject: '', role }, token: 't' })

const classes = [
  { id: 10, name: '10a', studentCount: 2 },
  { id: 3, name: '7c', studentCount: 0 },
]
const pupils = [
  { id: 2, name: 'Emilia Richter', class: '10a', birthdate: '2010-07-01', status: 'anwesend' },
  { id: 19, name: 'Hans Meyer', class: '10a', birthdate: '2010-09-09', status: 'krank' },
]
const absence = {
  id: 'absence-19-2026-12-11',
  type: 'absence',
  kind: 'Fehlzeit',
  date: '2026-12-11',
  startTime: '',
  endTime: '',
  title: 'Hans Meyer: krank (Std. 1, 2)',
  note: 'Grippe',
  className: '10a',
  studentId: 19,
  studentName: 'Hans Meyer',
  status: 'krank',
  appointmentId: null,
}
const meeting = {
  ...absence,
  id: 'appointment-4',
  type: 'appointment',
  kind: 'Elternsprechtag',
  date: '2026-12-22',
  startTime: '16:00',
  endTime: '16:20',
  title: 'Elternsprechtag Hans',
  note: '',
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
  vi.mocked(listClasses).mockResolvedValue(classes)
  vi.mocked(listClassStudents).mockResolvedValue({ items: pupils, total: 2 })
  vi.mocked(getCalendar).mockResolvedValue({ events: [absence, meeting] })
  vi.mocked(createAppointment).mockResolvedValue({})
  vi.mocked(deleteAppointment).mockResolvedValue(null)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('CalendarView', () => {
  it('lädt den Monat samt Randtagen und zeigt Tages- und Monatsliste', async () => {
    login('Lehrer')
    const wrapper = mountView(CalendarView)
    await flushPromises()

    expect(getCalendar).toHaveBeenLastCalledWith({
      classId: '',
      studentId: '',
      from: '2026-11-24',
      to: '2027-01-07',
    })
    expect(wrapper.findAll('[data-test="month-event"]')).toHaveLength(2)
    expect(wrapper.get('[data-test="day-empty"]').exists()).toBe(true)

    const cal = calendarStub.instance
    cal.context.selectedDates = ['2026-12-11']
    cal.options.onClickDate(cal)
    await flushPromises()
    expect(wrapper.get('[data-test="day-event"]').text()).toContain('Hans Meyer: krank')
    expect(wrapper.get('#ap-date').element.value).toBe('2026-12-11')
  })

  it('lädt beim Monatswechsel neu', async () => {
    login('Lehrer')
    mountView(CalendarView)
    await flushPromises()
    const cal = calendarStub.instance

    cal.options.onClickArrow(cal) // gleicher Monat: kein neuer Aufruf
    expect(getCalendar).toHaveBeenCalledTimes(1)
    Object.assign(cal.context, { selectedMonth: 0, selectedYear: 2027 })
    cal.options.onClickMonth(cal)
    await flushPromises()
    expect(getCalendar).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026-12-25' }))
  })

  it('markiert Tage mit Punkten und Screenreader-Beschriftung', async () => {
    login('Lehrer')
    mountView(CalendarView)
    await flushPromises()
    const cal = calendarStub.instance
    const dayEl = (iso, label) => {
      const el = document.createElement('div')
      el.dataset.vcDate = iso
      el.innerHTML = `<button aria-label="${label}">x</button>`
      cal.options.onCreateDateEls(cal, el)
      return el
    }

    const marked = dayEl('2026-12-11', '11. Dezember 2026')
    expect(marked.querySelectorAll('.cal-dot--absence')).toHaveLength(1)
    expect(marked.querySelector('button').getAttribute('aria-label')).toBe('11.12.2026: 1 Fehltag')
    const empty = dayEl('2026-12-13', '13. Dezember 2026')
    expect(empty.querySelector('.cal-dots')).toBeNull()
  })

  it('filtert nach Klasse und Schüler', async () => {
    login('Lehrer')
    const wrapper = mountView(CalendarView)
    await flushPromises()

    await wrapper.get('#cal-class').setValue(10)
    await flushPromises()
    expect(listClassStudents).toHaveBeenCalledWith(10, { limit: 100 })
    await wrapper.get('#cal-student').setValue(19)
    await flushPromises()
    expect(getCalendar).toHaveBeenLastCalledWith(
      expect.objectContaining({ classId: 10, studentId: 19 }),
    )
  })

  it('legt Elternsprechtage (mit Schüler) und Klassentermine (ohne) an', async () => {
    login('Lehrer')
    const wrapper = mountView(CalendarView)
    await flushPromises()

    await wrapper.get('#appointment-form').trigger('submit')
    expect(wrapper.get('#appointment-form [role="alert"]').text()).toContain('Titel')

    await wrapper.get('#ap-class').setValue(10)
    await flushPromises()
    await wrapper.get('#ap-student').setValue(19)
    await wrapper.get('#ap-title').setValue('Gespräch')
    await wrapper.get('#ap-start').setValue('15:00')
    await wrapper.get('#appointment-form').trigger('submit')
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

    await wrapper.get('#ap-title').setValue('Ausflug')
    await wrapper.get('#appointment-form').trigger('submit')
    await flushPromises()
    expect(createAppointment).toHaveBeenLastCalledWith(
      expect.objectContaining({ studentId: null, title: 'Ausflug' }),
    )
  })

  it('zeigt einen Serverfehler beim Anlegen und löscht Termine', async () => {
    login('Lehrer')
    const wrapper = mountView(CalendarView)
    await flushPromises()
    vi.mocked(createAppointment).mockRejectedValueOnce(new Error('Kaputt'))
    await wrapper.get('#ap-title').setValue('Ausflug')
    await wrapper.get('#appointment-form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('#appointment-form [role="alert"]').text()).toContain('Kaputt')

    const cal = calendarStub.instance
    cal.context.selectedDates = ['2026-12-22']
    cal.options.onClickDate(cal)
    await flushPromises()
    await wrapper.get('[data-test="day-event"] .btn-danger').trigger('click')
    await flushPromises()
    expect(deleteAppointment).toHaveBeenCalledWith(4)
    expect(toasts.value.at(-1).message).toBe('Termin wurde gelöscht.')
  })

  it('zeigt Schülern weder Filter noch Formular und Sekretariat nur Filter', async () => {
    login('Schueler')
    const pupilView = mountView(CalendarView)
    await flushPromises()
    expect(pupilView.find('#cal-class').exists()).toBe(false)
    expect(pupilView.find('#appointment-form').exists()).toBe(false)
    expect(listClasses).not.toHaveBeenCalled()
    pupilView.unmount()

    login('Sekretariat')
    const office = mountView(CalendarView)
    await flushPromises()
    expect(office.find('#cal-class').exists()).toBe(true)
    expect(office.find('#appointment-form').exists()).toBe(false)
  })

  it('zeigt Fehler mit Retry, folgt dem Farbschema und räumt auf', async () => {
    login('Lehrer')
    vi.mocked(getCalendar).mockRejectedValueOnce(new Error('Offline'))
    const wrapper = mountView(CalendarView)
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Offline')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)

    const cal = calendarStub.instance
    currentTheme.value = currentTheme.value === 'dark' ? 'light' : 'dark'
    await flushPromises()
    expect(cal.themes).toEqual([currentTheme.value])
    wrapper.unmount()
    expect(cal.destroyed).toBe(true)
  })
})

describe('ClassesView', () => {
  it('listet Klassen und zeigt nach Auswahl die Schüler', async () => {
    const wrapper = mountView(ClassesView)
    await flushPromises()
    expect(wrapper.findAll('[data-test="class-btn"]')).toHaveLength(2)
    expect(wrapper.find('#class-name').exists()).toBe(false)

    await wrapper.findAll('[data-test="class-btn"]')[0].trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-test="class-student"]')).toHaveLength(2)
    expect(wrapper.text()).toContain('Hans Meyer')
  })

  it('legt Klassen und Schüler an und zeigt Fehler', async () => {
    login('Lehrer')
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
    expect(wrapper.find('#lesson-form').exists()).toBe(false)

    vi.mocked(listLessons).mockResolvedValue([])
    await wrapper.get('#cb-date').setValue('2020-01-01')
    await flushPromises()
    expect(wrapper.get('[data-test="no-lessons"]').text()).toContain('01.01.2020')
  })

  it('zeigt Schülern die Anwesenheit schreibgeschützt', async () => {
    login('Schueler')
    const wrapper = mountView(ClassbookView)
    await flushPromises()
    await wrapper.get('[data-test="attendance-btn"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-test="attendance-row"]')).toHaveLength(2)
    expect(wrapper.find('select[id^="att-status"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('nicht erfasst')
  })

  it('erfasst Anwesenheit als Lehrkraft', async () => {
    login('Lehrer')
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
    login('Lehrer')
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
})
