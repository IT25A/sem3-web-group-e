import { describe, it, expect } from 'vitest'
import {
  formatDateDe,
  formatDecimalDe,
  formatTimestampDe,
  getInitials,
  getLocalTodayIso,
  isValidEmail,
} from '../format'

describe('utils/format', () => {
  it('ermittelt das lokale Datum im ISO-Format ohne UTC-Verschiebung', () => {
    const localLateNight = new Date(2026, 11, 18, 0, 15, 0)
    expect(getLocalTodayIso(localLateNight)).toBe('2026-12-18')
    expect(getLocalTodayIso(new Date('invalid'))).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('formatiert ISO-Daten ins deutsche Format und behält Sonderfälle stabil', () => {
    expect(formatDateDe('2013-03-12')).toBe('12.03.2013')
    expect(formatDateDe(' 2026-12-18 ')).toBe('18.12.2026')
    expect(formatDateDe('18.12.2026')).toBe('18.12.2026')
    expect(formatDateDe('')).toBe('')
    expect(formatDateDe(null)).toBe('')
  })

  it('formatiert Zeitstempel auf Deutsch und liefert leeren String bei ungültiger Eingabe', () => {
    expect(formatTimestampDe('2026-12-18T10:30:00.000Z')).toMatch(/\d{2}\.\d{2}\.\d{2}/)
    expect(formatTimestampDe('')).toBe('')
    expect(formatTimestampDe('kein-datum')).toBe('')
    expect(formatTimestampDe(null)).toBe('')
  })

  it('formatiert Zahlen mit deutschem Dezimalkomma', () => {
    expect(formatDecimalDe(61.1)).toBe('61,1')
    expect(formatDecimalDe(0)).toBe('0')
    expect(formatDecimalDe(Number.NaN)).toBe('0')
    expect(formatDecimalDe(Infinity)).toBe('0')
  })

  it('prüft E-Mail-Adressen zuverlässig', () => {
    expect(isValidEmail('lehrer@schule.de')).toBe(true)
    expect(isValidEmail(' lehrer@schule.de ')).toBe(true)
    expect(isValidEmail('ungueltig')).toBe(false)
    expect(isValidEmail('')).toBe(false)
    expect(isValidEmail(null)).toBe(false)
  })

  it('berechnet Initialen inkl. Fallback für leere Werte', () => {
    expect(getInitials('Lukas Bergmann')).toBe('LB')
    expect(getInitials('  anna  von  berg  ')).toBe('AV')
    expect(getInitials('Clara')).toBe('C')
    expect(getInitials('   ', 'S')).toBe('S')
    expect(getInitials(null, 'L')).toBe('L')
  })
})
