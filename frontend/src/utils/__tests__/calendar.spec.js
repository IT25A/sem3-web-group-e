import { describe, expect, it } from 'vitest'
import {
  buildMonthGrid,
  eventCategory,
  formatMonthTitle,
  shiftIsoDate,
  shiftMonth,
} from '../calendar'

describe('calendar utils', () => {
  it('formatiert Monatstitel und verschiebt Monate über den Jahreswechsel', () => {
    expect(formatMonthTitle(2026, 11)).toBe('Dezember 2026')
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, monthIndex: 0 })
    expect(shiftMonth(2027, 0, -1)).toEqual({ year: 2026, monthIndex: 11 })
  })

  it('verschiebt ISO-Daten ohne Zeitzonen-Drift', () => {
    expect(shiftIsoDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftIsoDate('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftIsoDate('2026-10-25', 7)).toBe('2026-11-01')
  })

  it('baut ein Montag-bis-Sonntag-Raster mit vollständigen Wochen', () => {
    const grid = buildMonthGrid(2026, 11)
    expect(grid).toHaveLength(35)
    expect(grid[0]).toMatchObject({ iso: '2026-11-30', inCurrentMonth: false })
    expect(grid.filter((c) => c.inCurrentMonth)).toHaveLength(31)
    expect(grid[5].isWeekend && grid[6].isWeekend).toBe(true)
    expect(buildMonthGrid(2027, 1)).toHaveLength(28)
  })

  it('ordnet Einträge den vier Farbkategorien zu', () => {
    const absence = (status) => ({ type: 'absence', kind: 'Fehlzeit', status })
    expect(eventCategory(absence('krank'))).toBe('sick')
    expect(eventCategory(absence('unentschuldigt'))).toBe('absence')
    expect(eventCategory({ type: 'appointment', kind: 'Elternsprechtag' })).toBe('meeting')
    expect(eventCategory({ type: 'appointment', kind: 'Klassentermin' })).toBe('appointment')
  })
})
