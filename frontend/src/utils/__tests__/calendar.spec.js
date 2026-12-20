import { describe, it, expect } from 'vitest'
import {
  ABSENCE_GROUP_FILTER,
  buildMonthGrid,
  formatMonthTitle,
  getCalendarTypeClass,
  isAbsenceType,
  isValidIsoDate,
  matchesCalendarTypeFilter,
  mergeTodayAbsences,
  shiftIsoDate,
  shiftMonth,
  WEEKDAY_LABELS,
} from '../calendar'

describe('calendar utils', () => {
  it('formatiert Monatstitel und wechselt Monate inklusive Jahreswechsel', () => {
    expect(WEEKDAY_LABELS).toEqual(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'])
    expect(formatMonthTitle(2026, 11)).toBe('Dezember 2026')
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, monthIndex: 0 })
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, monthIndex: 11 })
    expect(shiftMonth(2026, 5, 2)).toEqual({ year: 2026, monthIndex: 7 })
  })

  it('erzeugt ein montagsbasiertes Monatsraster ohne UTC-Verschiebung', () => {
    const dec2026 = buildMonthGrid(2026, 11)
    expect(dec2026.length).toBe(35)
    expect(dec2026[0]).toEqual({
      iso: '2026-11-30',
      day: 30,
      inCurrentMonth: false,
      isWeekend: false,
    })
    expect(dec2026[1]).toEqual({
      iso: '2026-12-01',
      day: 1,
      inCurrentMonth: true,
      isWeekend: false,
    })
    expect(dec2026[5].isWeekend).toBe(true)
    expect(dec2026[6].isWeekend).toBe(true)

    const feb2027 = buildMonthGrid(2027, 1)
    expect(feb2027).toHaveLength(28)
    expect(feb2027[0].iso).toBe('2027-02-01')
    expect(feb2027[27].iso).toBe('2027-02-28')

    const feb2024 = buildMonthGrid(2024, 1)
    expect(feb2024.some((cell) => cell.iso === '2024-02-29' && cell.inCurrentMonth)).toBe(true)
  })

  it('erkennt Fehlzeit-Typen korrekt', () => {
    expect(isAbsenceType('Fehlzeit')).toBe(true)
    expect(isAbsenceType('Krankheitstag')).toBe(true)
    expect(isAbsenceType('Termin')).toBe(false)
    expect(isAbsenceType('Gespräch')).toBe(false)
  })

  it('unterstützt den Gruppenfilter für Fehltage und Einzeltypen', () => {
    expect(matchesCalendarTypeFilter('Termin', '')).toBe(true)
    expect(matchesCalendarTypeFilter('Krankheitstag', ABSENCE_GROUP_FILTER)).toBe(true)
    expect(matchesCalendarTypeFilter('Fehlzeit', ABSENCE_GROUP_FILTER)).toBe(true)
    expect(matchesCalendarTypeFilter('Termin', ABSENCE_GROUP_FILTER)).toBe(false)
    expect(matchesCalendarTypeFilter('Gespräch', ABSENCE_GROUP_FILTER)).toBe(false)
    expect(matchesCalendarTypeFilter('Gespräch', 'Gespräch')).toBe(true)
    expect(matchesCalendarTypeFilter('Termin', 'Gespräch')).toBe(false)
  })

  it('sortiert Einträge desselben Tages nach Priorität (Krankheitstag zuerst)', () => {
    const sameDay = [
      {
        id: 1,
        studentId: 1,
        studentName: 'Anna',
        studentClass: '10a',
        type: 'Gespräch',
        date: '2026-12-20',
        note: 'G',
      },
      {
        id: 2,
        studentId: 1,
        studentName: 'Anna',
        studentClass: '10a',
        type: 'Termin',
        date: '2026-12-20',
        note: 'T',
      },
      {
        id: 3,
        studentId: 1,
        studentName: 'Anna',
        studentClass: '10a',
        type: 'Fehlzeit',
        date: '2026-12-20',
        note: 'F',
      },
      {
        id: 4,
        studentId: 1,
        studentName: 'Anna',
        studentClass: '10a',
        type: 'Krankheitstag',
        date: '2026-12-20',
        note: 'K',
      },
    ]

    const sorted = mergeTodayAbsences([], sameDay, '2026-12-20')
    expect(sorted.map((e) => e.type)).toEqual(['Krankheitstag', 'Fehlzeit', 'Termin', 'Gespräch'])
  })

  it('validiert reale ISO-Kalenderdaten inklusive Schaltjahren', () => {
    expect(isValidIsoDate('2026-12-20')).toBe(true)
    expect(isValidIsoDate('2024-02-29')).toBe(true)
    expect(isValidIsoDate('2026-02-29')).toBe(false)
    expect(isValidIsoDate('2026-02-31')).toBe(false)
    expect(isValidIsoDate('20.12.2026')).toBe(false)
    expect(isValidIsoDate('')).toBe(false)
  })

  it('verschiebt ISO-Daten lokal über Monats- und Jahresgrenzen hinweg', () => {
    expect(shiftIsoDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftIsoDate('2026-01-01', -1)).toBe('2025-12-31')
    expect(shiftIsoDate('2026-12-20', 7)).toBe('2026-12-27')
    expect(shiftIsoDate('2026-12-20', -7)).toBe('2026-12-13')
    expect(shiftIsoDate('ungültig', 1)).toBe('ungültig')
  })

  it('liefert die passende Farbklasse für jeden Kalendertyp', () => {
    expect(getCalendarTypeClass('Krankheitstag')).toBe('type-sick')
    expect(getCalendarTypeClass('Fehlzeit')).toBe('type-absence')
    expect(getCalendarTypeClass('Termin')).toBe('type-appointment')
    expect(getCalendarTypeClass('Gespräch')).toBe('type-meeting')
    expect(getCalendarTypeClass('Unbekannt')).toBe('type-absence')
  })

  it('ergänzt heutige Tagesstatus-Fehlzeiten ohne Duplikate und ignoriert Noten/Bemerkungen', () => {
    const students = [
      { id: 1, name: 'Lukas Bergmann', class: '7c', status: 'anwesend' },
      { id: 2, name: 'Maja Krüger', class: '10c', status: 'krank' },
      { id: 3, name: 'Jonas Krause', class: '8b', status: 'entschuldigt' },
      { id: 4, name: 'Leon Fischer', class: '8c', status: 'krank' },
    ]
    const entries = [
      {
        id: 1,
        studentId: 1,
        studentName: 'Lukas Bergmann',
        studentClass: '7c',
        type: 'Note',
        date: '2026-12-20',
        note: 'Test 1',
      },
      {
        id: 2,
        studentId: 4,
        studentName: 'Leon Fischer',
        studentClass: '8c',
        type: 'Krankheitstag',
        date: '2026-12-20',
        note: 'Attest liegt vor',
      },
      {
        id: 3,
        studentId: 1,
        studentName: 'Lukas Bergmann',
        studentClass: '7c',
        type: 'Termin',
        date: '2026-12-19',
        note: 'Beratung',
      },
    ]

    const merged = mergeTodayAbsences(students, entries, '2026-12-20')

    expect(merged.some((e) => e.type === 'Note')).toBe(false)
    expect(merged.filter((e) => e.studentId === 4 && e.date === '2026-12-20')).toHaveLength(1)
    expect(
      merged.some(
        (e) =>
          e.studentId === 2 &&
          e.date === '2026-12-20' &&
          e.type === 'Krankheitstag' &&
          e.isStatusFallback === true,
      ),
    ).toBe(true)
    expect(
      merged.some(
        (e) =>
          e.studentId === 3 &&
          e.date === '2026-12-20' &&
          e.type === 'Fehlzeit' &&
          e.isStatusFallback === true,
      ),
    ).toBe(true)
    expect(merged[0].date).toBe('2026-12-19')
  })
})
