import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { listClasses } from '../../api/classes'
import { getLesson } from '../../api/lessons'
import { clearSession, setSession } from '../../stores/auth'
import { currentTheme } from '../../stores/theme'
import { toasts } from '../../stores/toast'

const calendarStub = vi.hoisted(() => ({ instance: null }))

// Die Bibliothek selbst (DOM-Rendering) wird im Browser geprüft; hier zählt unsere Anbindung.
vi.mock('vanilla-calendar-pro', () => ({
  Calendar: class {
    constructor(el, options) {
      this.el = el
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

const { default: CalendarView } = await import('../CalendarView.vue')
const { default: ClassesView } = await import('../ClassesView.vue')
const { default: ClassbookView } = await import('../ClassbookView.vue')

const RouterLink = { props: ['to'], template: '<a :href="to"><slot /></a>' }
const mountView = (view) => mount(view, { global: { stubs: { RouterLink } } })

const teacher = {
  name: 'Max Mustermann',
  email: 'lehrer@schule.de',
  subject: 'Mathe',
  role: 'Lehrer',
}
const secretary = {
  name: 'Erika',
  email: 'sekretariat@schule.de',
  subject: '',
  role: 'Sekretariat',
}
const pupil = { name: 'Hans Meyer', email: 'schueler@schule.de', subject: '', role: 'Schueler' }
const login = (user) => setSession({ user, token: `tok-${user.role}` })
const classIdOf = async (name) => (await listClasses()).find((c) => c.name === name).id

beforeEach(() => {
  localStorage.clear()
  clearSession()
  toasts.value = []
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 20, 12, 0))
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('CalendarView (Lehrkraft)', () => {
  it('zeigt die Einträge des Monats und die Einträge des gewählten Tages', async () => {
    login(teacher)
    const wrapper = mountView(CalendarView)
    await flushPromises()

    expect(wrapper.findAll('[data-test="month-event"]')).toHaveLength(7)
    expect(wrapper.get('[data-test="day-empty"]').text()).toContain('Keine Einträge')

    const cal = calendarStub.instance
    cal.context.selectedDates = ['2026-12-11']
    cal.options.onClickDate(cal)
    await flushPromises()
    const titles = wrapper.findAll('[data-test="day-event"] strong').map((s) => s.text())
    expect(titles).toEqual([
      'Hans Meyer: krank (Std. 1, 2)',
      'Emilia Richter: entschuldigt (Std. 1)',
    ])
    expect(wrapper.get('#ap-date').element.value).toBe('2026-12-11')
  })

  it('lädt beim Monatswechsel neu und ignoriert unveränderte Monate', async () => {
    login(teacher)
    const wrapper = mountView(CalendarView)
    await flushPromises()
    const cal = calendarStub.instance

    cal.options.onClickArrow(cal)
    await flushPromises()
    expect(wrapper.get('#month-heading').text()).toContain('Dezember 2026')

    Object.assign(cal.context, { selectedMonth: 0, selectedYear: 2027 })
    cal.options.onClickMonth(cal)
    await flushPromises()
    expect(wrapper.get('#month-heading').text()).toContain('Januar 2027')
    expect(wrapper.findAll('[data-test="month-event"]')).toHaveLength(6)
  })

  it('markiert Tage mit Punkten und Screenreader-Beschriftung', async () => {
    login(teacher)
    mountView(CalendarView)
    await flushPromises()
    const cal = calendarStub.instance

    const day = document.createElement('div')
    day.dataset.vcDate = '2026-12-11'
    day.innerHTML = '<button aria-label="11. Dezember 2026">11</button>'
    cal.options.onCreateDateEls(cal, day)
    expect(day.querySelectorAll('.cal-dot--absence')).toHaveLength(1)
    expect(day.querySelector('button').getAttribute('aria-label')).toBe('11.12.2026: 2 Fehltage')

    const empty = document.createElement('div')
    empty.dataset.vcDate = '2026-12-13'
    empty.innerHTML = '<button aria-label="13. Dezember 2026">13</button>'
    cal.options.onCreateDateEls(cal, empty)
    expect(empty.querySelector('.cal-dots')).toBeNull()
    expect(empty.querySelector('button').getAttribute('aria-label')).toBe('13. Dezember 2026')
  })

  it('filtert nach Klasse und Schüler', async () => {
    login(teacher)
    const wrapper = mountView(CalendarView)
    await flushPromises()

    await wrapper.get('#cal-class').setValue(await classIdOf('10a'))
    await flushPromises()
    const rows = wrapper.findAll('[data-test="month-event"]').map((r) => r.text())
    expect(rows).toHaveLength(3)
    expect(rows.every((r) => r.includes('10a'))).toBe(true)

    const options = wrapper.findAll('#cal-student option').map((o) => o.text())
    expect(options).toContain('Hans Meyer')
    await wrapper
      .get('#cal-student')
      .setValue(
        wrapper.findAll('#cal-student option').find((o) => o.text() === 'Hans Meyer').element.value,
      )
    await flushPromises()
    expect(
      wrapper
        .findAll('[data-test="month-event"]')
        .map((r) => r.text())
        .join(),
    ).toContain('Hans Meyer')
    expect(wrapper.findAll('[data-test="month-event"]')).toHaveLength(2)
  })

  it('legt Klassentermine und Elternsprechtage an, bearbeitet und löscht sie', async () => {
    login(teacher)
    const wrapper = mountView(CalendarView)
    await flushPromises()
    const tenA = await classIdOf('10a')

    // Validierung: Elternsprechtag ohne Schüler
    await wrapper.get('#ap-class').setValue(tenA)
    await flushPromises()
    await wrapper.get('#ap-title').setValue('Gespräch')
    await wrapper.get('#appointment-form').trigger('submit')
    expect(wrapper.get('#appointment-form [role="alert"]').text()).toContain('Schüler')

    // Elternsprechtag anlegen
    const student = wrapper.findAll('#ap-student option').find((o) => o.text() === 'Anna Müller')
    await wrapper.get('#ap-student').setValue(student.element.value)
    await wrapper.get('#ap-start').setValue('15:00')
    await wrapper.get('#ap-end').setValue('15:20')
    await wrapper.get('#appointment-form').trigger('submit')
    await flushPromises()
    expect(toasts.value.at(-1).message).toBe('Termin wurde angelegt.')
    const created = wrapper
      .findAll('[data-test="day-event"]')
      .find((e) => e.text().includes('Gespräch'))
    expect(created.text()).toContain('15:00–15:20 Uhr')
    expect(created.text()).toContain('Anna Müller')

    // Bearbeiten: Schüler bleibt erhalten
    await created
      .findAll('button')
      .find((b) => b.text() === 'Bearbeiten')
      .trigger('click')
    await flushPromises()
    expect(wrapper.get('#form-heading').text()).toBe('Termin bearbeiten')
    expect(wrapper.get('#ap-student').element.selectedOptions[0].textContent).toBe('Anna Müller')
    await wrapper.get('#ap-title').setValue('Gespräch verschoben')
    await wrapper.get('#ap-end').setValue('14:00')
    await wrapper.get('#appointment-form').trigger('submit')
    expect(wrapper.get('#appointment-form [role="alert"]').text()).toContain('Ende')
    await wrapper.get('#ap-end').setValue('15:50')
    await wrapper.get('#appointment-form').trigger('submit')
    await flushPromises()
    expect(toasts.value.at(-1).message).toBe('Termin wurde aktualisiert.')
    expect(wrapper.text()).toContain('Gespräch verschoben')

    // Löschen
    const edited = wrapper
      .findAll('[data-test="day-event"]')
      .find((e) => e.text().includes('verschoben'))
    await edited
      .findAll('button')
      .find((b) => b.text() === 'Löschen')
      .trigger('click')
    await flushPromises()
    expect(toasts.value.at(-1).message).toBe('Termin wurde gelöscht.')
    expect(wrapper.text()).not.toContain('Gespräch verschoben')
  })

  it('legt einen Klassentermin ohne Schüler an und kann die Bearbeitung abbrechen', async () => {
    login(teacher)
    const wrapper = mountView(CalendarView)
    await flushPromises()
    await wrapper.get('#ap-class').setValue(await classIdOf('7c'))
    await wrapper.get('#ap-kind').setValue('Klassentermin')
    expect(wrapper.find('#ap-student').exists()).toBe(false)
    await wrapper.get('#ap-title').setValue('Wandertag')
    await wrapper.get('#appointment-form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[data-test="day-event"]').text()).toContain('Wandertag')

    await wrapper.get('[data-test="day-event"] .btn:not(.btn-danger)').trigger('click')
    await wrapper
      .findAll('#appointment-form button')
      .find((b) => b.text() === 'Abbrechen')
      .trigger('click')
    expect(wrapper.get('#form-heading').text()).toBe('Neuer Termin')
  })

  it('folgt dem Farbschema und räumt den Kalender beim Verlassen auf', async () => {
    login(teacher)
    const wrapper = mountView(CalendarView)
    await flushPromises()
    const cal = calendarStub.instance
    expect(cal.options.selectedTheme).toBe(currentTheme.value)

    currentTheme.value = currentTheme.value === 'dark' ? 'light' : 'dark'
    await flushPromises()
    expect(cal.themes).toEqual([currentTheme.value])

    wrapper.unmount()
    expect(cal.destroyed).toBe(true)
  })
})

describe('CalendarView (Schüler & Sekretariat)', () => {
  it('zeigt Schülern keine Filter und kein Terminformular, nur eigene Einträge', async () => {
    login(pupil)
    const wrapper = mountView(CalendarView)
    await flushPromises()

    expect(wrapper.get('[data-test="calendar-subtitle"]').text()).toContain('deine')
    expect(wrapper.find('#cal-class').exists()).toBe(false)
    expect(wrapper.find('#appointment-form').exists()).toBe(false)
    const rows = wrapper.findAll('[data-test="month-event"]').map((r) => r.text())
    expect(rows).toHaveLength(2)
    expect(rows.join()).toContain('Hans Meyer')
    expect(rows.join()).not.toContain('Emilia')
  })

  it('erlaubt dem Sekretariat Filter, aber kein Anlegen oder Löschen', async () => {
    login(secretary)
    const wrapper = mountView(CalendarView)
    await flushPromises()
    expect(wrapper.find('#cal-class').exists()).toBe(true)
    expect(wrapper.find('#appointment-form').exists()).toBe(false)
  })

  it('zeigt einen Fehler mit Retry, wenn der Kalender nicht geladen werden kann', async () => {
    const wrapper = mountView(CalendarView)
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('angemeldet')

    login(teacher)
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-test="month-event"]').length).toBeGreaterThan(0)
  })
})

describe('ClassesView', () => {
  it('bietet das Löschen nur für leere Klassen an', async () => {
    login(teacher)
    const wrapper = mountView(ClassesView)
    await flushPromises()
    const select = async (name) => {
      await wrapper
        .findAll('[data-test="class-btn"]')
        .find((b) => b.text().startsWith(name))
        .trigger('click')
      await flushPromises()
    }

    await select('10a')
    expect(wrapper.find('.delete-class').exists()).toBe(false)

    await wrapper.get('#class-name').setValue('9x')
    await wrapper.get('.inline-form').trigger('submit')
    await flushPromises()
    await wrapper.get('.delete-class').trigger('click')
    await flushPromises()
    expect(toasts.value.at(-1).message).toBe('Klasse 9x wurde gelöscht.')
    expect(wrapper.findAll('[data-test="class-btn"]').some((b) => b.text().startsWith('9x'))).toBe(
      false,
    )
    expect(wrapper.text()).toContain('Wähle links eine Klasse aus')
  })

  it('listet Klassen und zeigt nach Auswahl die Schüler', async () => {
    const wrapper = mountView(ClassesView)
    await flushPromises()
    expect(wrapper.findAll('[data-test="class-btn"]').length).toBeGreaterThanOrEqual(12)
    expect(wrapper.find('#class-name').exists()).toBe(false)

    const tenA = wrapper.findAll('[data-test="class-btn"]').find((b) => b.text().startsWith('10a'))
    await tenA.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-test="class-student"]').length).toBeGreaterThanOrEqual(4)
    expect(wrapper.text()).toContain('Hans Meyer')
  })

  it('legt als Lehrkraft Klassen und Schüler an und validiert die Eingaben', async () => {
    login(teacher)
    const wrapper = mountView(ClassesView)
    await flushPromises()

    await wrapper.get('#class-name').setValue('Klasse')
    await wrapper.get('.inline-form').trigger('submit')
    expect(wrapper.get('.inline-form [role="alert"]').text()).toContain('Jahrgang')

    await wrapper.get('#class-name').setValue('8d')
    await wrapper.get('.inline-form').trigger('submit')
    await flushPromises()
    expect(toasts.value.at(-1).message).toBe('Klasse 8d wurde angelegt.')
    expect(wrapper.get('[data-test="no-students"]').text()).toContain('noch keine Schüler')

    await wrapper.get('#class-name').setValue('8d')
    await wrapper.get('.inline-form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('.inline-form [role="alert"]').text()).toContain('existiert bereits')

    await wrapper.get('.student-form').trigger('submit')
    expect(wrapper.get('.student-form [role="alert"]').text()).toContain('Name')
    await wrapper.get('#cs-name').setValue('Neu Hinzu')
    await wrapper.get('.student-form').trigger('submit')
    expect(wrapper.get('.student-form [role="alert"]').text()).toContain('Geburtsdatum')
    await wrapper.get('#cs-birthdate').setValue('2012-02-02')
    await wrapper.get('#cs-email').setValue('kaputt')
    await wrapper.get('.student-form').trigger('submit')
    expect(wrapper.get('.student-form [role="alert"]').text()).toContain('E-Mail')
    await wrapper.get('#cs-email').setValue('neu@schule.de')
    await wrapper.get('.student-form').trigger('submit')
    await flushPromises()
    expect(toasts.value.at(-1).message).toContain('Neu Hinzu wurde zu 8d hinzugefügt')
    expect(wrapper.findAll('[data-test="class-student"]')).toHaveLength(1)
    expect(wrapper.text()).toContain('1 Schüler')
  })
})

describe('ClassbookView', () => {
  it('zeigt die Stunden der ersten Klasse (10a) und filtert nach Datum', async () => {
    const wrapper = mountView(ClassbookView)
    await flushPromises()
    expect(wrapper.findAll('[data-test="lesson-row"]')).toHaveLength(2)
    expect(wrapper.find('#lesson-form').exists()).toBe(false)

    await wrapper.get('#cb-date').setValue('2020-01-01')
    await flushPromises()
    expect(wrapper.get('[data-test="no-lessons"]').text()).toContain('01.01.2020')

    await wrapper.get('#cb-class').setValue(await classIdOf('9a'))
    await wrapper.get('#cb-date').setValue('')
    await flushPromises()
    expect(wrapper.findAll('[data-test="lesson-row"]')).toHaveLength(1)
    expect(wrapper.text()).toContain('Industrialisierung')
  })

  it('zeigt Schülern die Anwesenheit schreibgeschützt', async () => {
    login(pupil)
    const wrapper = mountView(ClassbookView)
    await flushPromises()
    await wrapper.get('[data-test="attendance-btn"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-test="attendance-row"]')).toHaveLength(4)
    expect(wrapper.find('select[id^="att-status"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('krank')

    await wrapper.get('[data-test="attendance-btn"]').trigger('click')
    expect(wrapper.find('[data-test="attendance-row"]').exists()).toBe(false)
  })

  it('erfasst Anwesenheit als Lehrkraft', async () => {
    login(teacher)
    const wrapper = mountView(ClassbookView)
    await flushPromises()
    await wrapper.get('[data-test="attendance-btn"]').trigger('click')
    await flushPromises()

    const row = wrapper
      .findAll('[data-test="attendance-row"]')
      .find((r) => r.text().includes('Anna Müller'))
    await row.get('select').setValue('krank')
    await row.get('input[type="text"]').setValue('Grippe')
    await row.get('button').trigger('click')
    await flushPromises()
    expect(toasts.value.at(-1).message).toBe('Anna Müller: krank')
    const anna = (await getLesson(1)).attendance.find((a) => a.studentName === 'Anna Müller')
    expect([anna.status, anna.note]).toEqual(['krank', 'Grippe'])

    // Zweite Stunde öffnen: die Anwesenheitsliste wechselt zur neuen Stunde
    const lessonRows = wrapper.findAll('[data-test="lesson-row"]')
    await lessonRows[1].get('[data-test="attendance-btn"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-test="attendance-row"]')).toHaveLength(4)
  })

  it('erstellt, bearbeitet und löscht Einträge mit Validierung', async () => {
    login(teacher)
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
    await wrapper.get('#ls-homework').setValue('Versuch')
    await wrapper.get('#lesson-form').trigger('submit')
    await flushPromises()
    expect(toasts.value.at(-1).message).toBe('Eintrag wurde angelegt.')
    const row = () =>
      wrapper.findAll('[data-test="lesson-row"]').find((r) => r.text().includes('Optik'))
    expect(row().text()).toContain('Versuch')

    await row()
      .findAll('button')
      .find((b) => b.text() === 'Bearbeiten')
      .trigger('click')
    expect(wrapper.get('#lesson-form-heading').text()).toBe('Eintrag bearbeiten')
    await wrapper.get('#ls-topic').setValue('Optik: Linsen')
    await wrapper.get('#lesson-form').trigger('submit')
    await flushPromises()
    expect(toasts.value.at(-1).message).toBe('Eintrag wurde aktualisiert.')
    expect(wrapper.text()).toContain('Optik: Linsen')

    await row()
      .findAll('button')
      .find((b) => b.text() === 'Löschen')
      .trigger('click')
    await flushPromises()
    expect(toasts.value.at(-1).message).toBe('Eintrag wurde gelöscht.')
    expect(wrapper.text()).not.toContain('Optik: Linsen')
  })
})
