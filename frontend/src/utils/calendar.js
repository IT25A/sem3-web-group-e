import { getLocalTodayIso } from './format'

/**
 * Kurznamen der Wochentage (Montag bis Sonntag) für die Kalenderkopfzeile.
 * @type {readonly string[]}
 */
export const WEEKDAY_LABELS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

/**
 * Deutsche Monatsnamen (0-basiert).
 * @type {readonly string[]}
 */
export const MONTH_LABELS = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
]

/**
 * Anzeigenamen der Kategorien eines Kalendereintrags.
 * @type {Readonly<Record<'sick' | 'absence' | 'appointment' | 'meeting', string>>}
 */
export const CATEGORY_LABELS = {
  sick: 'Krank',
  absence: 'Fehlzeit',
  appointment: 'Klassentermin',
  meeting: 'Elternsprechtag',
}

/**
 * Ordnet einen Kalendereintrag der API einer Farbkategorie zu:
 * krank → `sick`, entschuldigt/unentschuldigt → `absence`, Klassentermin → `appointment`,
 * Elternsprechtag → `meeting`.
 * @param {{type: string, kind: string, status: string | null}} event Eintrag aus `GET /calendar`
 * @returns {'sick' | 'absence' | 'appointment' | 'meeting'} Kategorie
 */
export function eventCategory(event) {
  if (event.type === 'absence') return event.status === 'krank' ? 'sick' : 'absence'
  return event.kind === 'Elternsprechtag' ? 'meeting' : 'appointment'
}

/**
 * Liefert die CSS-Farbklasse für eine Kategorie (`type-sick`, `type-absence`, …).
 * @param {string} category Kategorie aus `eventCategory`
 * @returns {string} CSS-Klasse
 */
export function categoryClass(category) {
  return `type-${category}`
}

/**
 * Formatiert Jahr und 0-basierten Monat als deutsche Überschrift (z. B. `Dezember 2026`).
 * @param {number} year Vierstellige Jahreszahl
 * @param {number} monthIndex 0-basierter Monat (0 = Januar .. 11 = Dezember)
 * @returns {string} Formatierter Monatstitel
 */
export function formatMonthTitle(year, monthIndex) {
  const safeDate = new Date(year, monthIndex, 1)
  return `${MONTH_LABELS[safeDate.getMonth()]} ${safeDate.getFullYear()}`
}

/**
 * Verschiebt einen Monat lokal-zeitzonensicher um `delta` Monate (inkl. Jahreswechsel).
 * @param {number} year Aktuelles Jahr
 * @param {number} monthIndex Aktueller 0-basierter Monat
 * @param {number} delta Verschiebung in Monaten (z. B. -1 oder +1)
 * @returns {{year: number, monthIndex: number}} Neues Jahr und neuer 0-basierter Monat
 */
export function shiftMonth(year, monthIndex, delta) {
  const shifted = new Date(year, monthIndex + delta, 1)
  return { year: shifted.getFullYear(), monthIndex: shifted.getMonth() }
}

/**
 * Verschiebt ein ISO-Datum (`YYYY-MM-DD`) lokal-zeitzonensicher um `deltaDays` Tage.
 * @param {string} isoDate Ausgangsdatum
 * @param {number} deltaDays Verschiebung in Tagen (z. B. -1, +1, -7, +7)
 * @returns {string} Verschobenes ISO-Datum
 */
export function shiftIsoDate(isoDate, deltaDays) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return getLocalTodayIso(new Date(year, month - 1, day + deltaDays))
}

/**
 * Erzeugt ein vollständiges Monatsraster (Montag bis Sonntag, 28–42 Zellen) ohne UTC-Drift.
 * @param {number} year Vierstellige Jahreszahl
 * @param {number} monthIndex 0-basierter Monat (0..11)
 * @returns {Array<{iso: string, day: number, inCurrentMonth: boolean, isWeekend: boolean}>} Tageszellen
 */
export function buildMonthGrid(year, monthIndex) {
  const firstOfMonth = new Date(year, monthIndex, 1)
  const targetYear = firstOfMonth.getFullYear()
  const targetMonth = firstOfMonth.getMonth()
  const mondayOffset = (firstOfMonth.getDay() + 6) % 7
  const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate()
  const totalCells = Math.ceil((mondayOffset + daysInMonth) / 7) * 7

  const cells = []
  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(targetYear, targetMonth, 1 - mondayOffset + i)
    const dayOfWeek = cellDate.getDay()
    cells.push({
      iso: getLocalTodayIso(cellDate),
      day: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === targetMonth && cellDate.getFullYear() === targetYear,
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    })
  }
  return cells
}
