import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import AbsenceCalendar from '../AbsenceCalendar.vue'
import * as studentsApi from '../../api/students'
import { ABSENCE_GROUP_FILTER } from '../../utils/calendar'

const RouterLinkStub = {
  props: ['to'],
  template: '<a :href="to"><slot /></a>',
}

const sampleData = {
  students: [
    { id: 1, name: 'Anna Müller', class: '10a', status: 'anwesend' },
    { id: 2, name: 'Leon Fischer', class: '8c', status: 'krank' },
  ],
  entries: [
    {
      id: 10,
      studentId: 1,
      studentName: 'Anna Müller',
      studentClass: '10a',
      type: 'Termin',
      date: '2026-12-20',
      note: 'Beratungstermin',
    },
    {
      id: 11,
      studentId: 2,
      studentName: 'Leon Fischer',
      studentClass: '8c',
      type: 'Gespräch',
      date: '2026-12-21',
      note: 'Elterngespräch',
    },
    {
      id: 12,
      studentId: 1,
      studentName: 'Anna Müller',
      studentClass: '10a',
      type: 'Fehlzeit',
      date: '2026-12-18',
      note: 'Zahnarzt',
    },
  ],
}

function mountCalendar() {
  return mount(AbsenceCalendar, {
    attachTo: document.body,
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
}

let wrapper

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 20, 10, 0, 0))
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('AbsenceCalendar', () => {
  it('zeigt vollständige Monatsübersicht, abgeleitete heutige Fehltage und stabile Zähler bei Typfilter', async () => {
    vi.spyOn(studentsApi, 'listStudentCalendarData').mockResolvedValue({
      students: [...sampleData.students],
      entries: [...sampleData.entries],
    })

    wrapper = mountCalendar()
    await flushPromises()

    expect(wrapper.get('[data-test="cal-month"]').text()).toBe('Dezember 2026')
    expect(wrapper.get('[data-test="sum-absences"]').text()).toContain('2')
    expect(wrapper.get('[data-test="sum-excused"]').text()).toContain('1')
    expect(wrapper.get('[data-test="sum-sick"]').text()).toContain('1')
    expect(wrapper.get('[data-test="sum-appointments"]').text()).toContain('1')
    expect(wrapper.get('[data-test="sum-meetings"]').text()).toContain('1')
    expect(wrapper.get('[data-test="selected-date-heading"]').text()).toContain('20.12.2026')
    expect(wrapper.findAll('[data-test="day-entry"]')).toHaveLength(2)
    expect(wrapper.text()).toContain('Tagesstatus')

    // Monatszähler bleiben trotz Typfilter stabil
    await wrapper.find('#cal-filter-type').setValue('Termin')
    expect(wrapper.get('[data-test="sum-absences"]').text()).toContain('2')
    expect(wrapper.get('[data-test="sum-sick"]').text()).toContain('1')
    expect(wrapper.get('[data-test="sum-meetings"]').text()).toContain('1')
    expect(wrapper.findAll('[data-test="day-entry"]')).toHaveLength(1)

    // Interaktive Summary-Pills schalten Gruppen- und Einzeltypfilter um
    await wrapper.get('[data-test="sum-absences"]').trigger('click')
    expect(wrapper.find('#cal-filter-type').element.value).toBe(ABSENCE_GROUP_FILTER)
    expect(wrapper.get('[data-test="sum-absences"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('[data-test="day-entry"]')).toHaveLength(1)
    expect(wrapper.text()).toContain('Tagesstatus')

    // Erneuter Klick hebt den Schnellfilter wieder auf
    await wrapper.get('[data-test="sum-absences"]').trigger('click')
    expect(wrapper.find('#cal-filter-type').element.value).toBe('')
    expect(wrapper.findAll('[data-test="day-entry"]')).toHaveLength(2)

    await wrapper.get('[data-test="sum-meetings"]').trigger('click')
    expect(wrapper.find('#cal-filter-type').element.value).toBe('Gespräch')
    expect(wrapper.findAll('[data-test="day-entry"]')).toHaveLength(0)
  })

  it('filtert nach Klasse, grenzt Schülerauswahl ein und synchronisiert Formular-Schüler', async () => {
    vi.spyOn(studentsApi, 'listStudentCalendarData').mockResolvedValue({
      students: [...sampleData.students],
      entries: [...sampleData.entries],
    })

    wrapper = mountCalendar()
    await flushPromises()

    await wrapper.find('#cal-filter-student').setValue('2')
    expect(wrapper.find('#cal-student').element.value).toBe('2')

    // Wechsel der Klasse auf 10a setzt inkompatiblen Schülerfilter zurück und grenzt Zähler ein
    await wrapper.find('#cal-filter-class').setValue('10a')
    await flushPromises()
    expect(wrapper.find('#cal-filter-student').element.value).toBe('')
    expect(wrapper.get('[data-test="sum-absences"]').text()).toContain('1')
    expect(wrapper.get('[data-test="sum-sick"]').text()).toContain('0')
    expect(wrapper.get('[data-test="sum-appointments"]').text()).toContain('1')

    const studentOptions = wrapper.findAll('#cal-filter-student option').map((o) => o.text())
    expect(studentOptions).toContain('Anna Müller (10a)')
    expect(studentOptions.some((t) => t.includes('Leon Fischer'))).toBe(false)
  })

  it('navigiert per Maus und Tastatur, filtert und setzt Filter zurück', async () => {
    vi.spyOn(studentsApi, 'listStudentCalendarData').mockResolvedValue({
      students: [...sampleData.students],
      entries: [...sampleData.entries],
    })

    wrapper = mountCalendar()
    await flushPromises()

    await wrapper.get('[data-test="cal-next"]').trigger('click')
    expect(wrapper.get('[data-test="cal-month"]').text()).toBe('Januar 2027')

    await wrapper.get('[data-test="cal-prev"]').trigger('click')
    expect(wrapper.get('[data-test="cal-month"]').text()).toBe('Dezember 2026')

    const day20 = wrapper.get('[data-date="2026-12-20"]')
    await day20.trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(wrapper.get('[data-test="selected-date-heading"]').text()).toContain('21.12.2026')
    expect(document.activeElement?.getAttribute('data-date')).toBe('2026-12-21')

    await wrapper.get('[data-date="2026-12-21"]').trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    expect(wrapper.get('[data-test="selected-date-heading"]').text()).toContain('28.12.2026')

    await wrapper.get('[data-date="2026-12-28"]').trigger('keydown', { key: 'PageDown' })
    await flushPromises()
    expect(wrapper.get('[data-test="cal-month"]').text()).toBe('Januar 2027')
    expect(wrapper.get('[data-test="selected-date-heading"]').text()).toContain('28.01.2027')

    await wrapper.get('[data-date="2027-01-28"]').trigger('keydown', { key: 'PageUp' })
    await flushPromises()
    expect(wrapper.get('[data-test="cal-month"]').text()).toBe('Dezember 2026')

    await wrapper.get('[data-date="2026-12-21"]').trigger('click')
    expect(wrapper.find('#cal-date').element.value).toBe('2026-12-21')
    expect(wrapper.text()).toContain('Elterngespräch')

    expect(wrapper.find('[data-test="cal-reset-filters"]').exists()).toBe(false)
    await wrapper.find('#cal-filter-type').setValue('Termin')
    await wrapper.find('#cal-filter-student').setValue('2')
    expect(wrapper.find('[data-test="cal-reset-filters"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-test="day-entry"]')).toHaveLength(0)

    await wrapper.get('[data-test="cal-reset-filters"]').trigger('click')
    expect(wrapper.find('#cal-filter-type').element.value).toBe('')
    expect(wrapper.find('#cal-filter-student').element.value).toBe('')
    await wrapper.get('[data-test="cal-today"]').trigger('click')
    expect(wrapper.get('[data-test="selected-date-heading"]').text()).toContain('20.12.2026')
    expect(wrapper.findAll('[data-test="day-entry"]')).toHaveLength(2)
  })

  it('validiert Datum und Beschreibung und hebt blockierende Filter nach dem Speichern auf', async () => {
    vi.spyOn(studentsApi, 'listStudentCalendarData').mockResolvedValue({
      students: [...sampleData.students],
      entries: [...sampleData.entries],
    })
    const addSpy = vi.spyOn(studentsApi, 'addStudentEntry').mockResolvedValue({
      id: 99,
      type: 'Krankheitstag',
      date: '2026-12-22',
      note: 'Grippe attestiert',
    })

    wrapper = mountCalendar()
    await flushPromises()

    await wrapper.find('#cal-note').setValue('A')
    await wrapper.find('.calendar-form').trigger('submit')
    await flushPromises()
    expect(addSpy).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Beschreibung muss mindestens 2 Zeichen lang sein.')

    await wrapper.find('#cal-date').setValue('')
    await wrapper.find('.calendar-form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Bitte ein gültiges Datum angeben.')

    // Aktiver Typfilter 'Termin' und abweichende Klasse werden für neuen Krankheitstag aufgehoben
    await wrapper.find('#cal-filter-type').setValue('Termin')
    await wrapper.find('#cal-filter-class').setValue('8c')
    await wrapper.find('#cal-student').setValue('1')
    await wrapper.find('#cal-type').setValue('Krankheitstag')
    await wrapper.find('#cal-date').setValue('2026-12-22')
    await wrapper.find('#cal-note').setValue('Grippe attestiert')
    await wrapper.find('.calendar-form').trigger('submit')
    await flushPromises()

    expect(addSpy).toHaveBeenCalledWith(1, {
      type: 'Krankheitstag',
      date: '2026-12-22',
      note: 'Grippe attestiert',
    })
    expect(wrapper.find('#cal-filter-type').element.value).toBe('')
    expect(wrapper.find('#cal-filter-class').element.value).toBe('')
    expect(wrapper.get('[data-test="selected-date-heading"]').text()).toContain('22.12.2026')
    expect(wrapper.text()).toContain('Grippe attestiert')
    expect(wrapper.find('#cal-note').element.value).toBe('')

    // Gruppenfilter 'Alle Fehltage' bleibt beim Speichern eines weiteren Krankheitstags erhalten
    await wrapper.find('#cal-filter-type').setValue(ABSENCE_GROUP_FILTER)
    await wrapper.find('#cal-student').setValue('1')
    await wrapper.find('#cal-type').setValue('Krankheitstag')
    await wrapper.find('#cal-date').setValue('2026-12-22')
    await wrapper.find('#cal-note').setValue('Zweite Meldung')
    await wrapper.find('.calendar-form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('#cal-filter-type').element.value).toBe(ABSENCE_GROUP_FILTER)
  })

  it('zeigt Lade- und Speicherfehler sauber an und erlaubt Retry', async () => {
    const loadSpy = vi
      .spyOn(studentsApi, 'listStudentCalendarData')
      .mockRejectedValueOnce(new Error('Kalender offline'))
      .mockResolvedValue({
        students: [...sampleData.students],
        entries: [...sampleData.entries],
      })
    vi.spyOn(studentsApi, 'addStudentEntry').mockRejectedValueOnce(new Error('Speichern kaputt'))

    wrapper = mountCalendar()
    await flushPromises()
    expect(wrapper.text()).toContain('Kalender offline')

    await wrapper.find('.error-row button').trigger('click')
    await flushPromises()
    expect(loadSpy).toHaveBeenCalledTimes(2)
    expect(wrapper.get('[data-test="cal-month"]').text()).toBe('Dezember 2026')

    await wrapper.find('#cal-note').setValue('Testbeschreibung')
    await wrapper.find('.calendar-form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Speichern kaputt')
  })
})
