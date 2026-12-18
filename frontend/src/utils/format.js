/**
 * Gemeinsame Formatierungs-, Validierungs- und Darstellungs-Helfer für SchulKompass.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * Gibt das heutige Datum in der lokalen Zeitzone im ISO-Format (`YYYY-MM-DD`) zurück.
 * Verhindert Tagesverschiebungen um Mitternacht durch `toISOString()` (UTC).
 * @param {Date} [date=new Date()] Referenzdatum
 * @returns {string} Lokales Datum als `YYYY-MM-DD`
 */
export function getLocalTodayIso(date = new Date()) {
  const target = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date()
  const year = target.getFullYear()
  const month = String(target.getMonth() + 1).padStart(2, '0')
  const day = String(target.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Formatiert ein ISO-Datum (`YYYY-MM-DD`) ins deutsche Format (`DD.MM.YYYY`).
 * @param {string} isoDate ISO-Datum (z. B. `2013-03-12`)
 * @returns {string} Formatiertes Datum oder Originalwert bzw. leerer String
 */
export function formatDateDe(isoDate) {
  if (typeof isoDate !== 'string' || !isoDate.trim()) return ''
  const trimmed = isoDate.trim()
  const match = ISO_DATE_REGEX.exec(trimmed)
  if (!match) return trimmed
  const [, year, month, day] = match
  return `${day}.${month}.${year}`
}

/**
 * Formatiert einen ISO-8601-Zeitstempel lesbar auf Deutsch.
 * @param {string} isoTimestamp ISO-8601-Zeitstempel
 * @returns {string} Lokalisiertes Datum mit Uhrzeit oder leerer String bei ungültigem Wert
 */
export function formatTimestampDe(isoTimestamp) {
  if (typeof isoTimestamp !== 'string' || !isoTimestamp.trim()) return ''
  const parsed = new Date(isoTimestamp)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleString('de-DE', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

/**
 * Formatiert eine Zahl einheitlich mit deutschem Dezimalkomma und Tausendertrenner.
 * @param {number} value Zu formatierender Zahlenwert
 * @returns {string} Deutsch formatierte Zahl oder `'0'` bei ungültiger Eingabe
 */
export function formatDecimalDe(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return '0'
  return num.toLocaleString('de-DE')
}

/**
 * Prüft, ob ein String eine syntaktisch gültige E-Mail-Adresse darstellt.
 * @param {string} value Zu prüfende E-Mail-Adresse
 * @returns {boolean} `true`, wenn das Format gültig ist
 */
export function isValidEmail(value) {
  if (typeof value !== 'string') return false
  return EMAIL_REGEX.test(value.trim())
}

/**
 * Berechnet maximal zwei Großbuchstaben-Initialen aus einem Namen.
 * @param {string | null | undefined} name Vollständiger Name
 * @param {string} [fallback='?'] Ersatzzeichen bei leerem Namen
 * @returns {string} Initialen in Großbuchstaben
 */
export function getInitials(name, fallback = '?') {
  if (typeof name !== 'string') return fallback
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return fallback
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}
