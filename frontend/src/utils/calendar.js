import { CALENDAR_ENTRY_TYPES } from '../api/students'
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

const CALENDAR_TYPE_SET = new Set(CALENDAR_ENTRY_TYPES)
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const TYPE_PRIORITY = {
  Krankheitstag: 0,
  Fehlzeit: 1,
  Termin: 2,
  Gespräch: 3,
}

/**
 * Spezieller Filterwert für alle Fehltage (`Fehlzeit` + `Krankheitstag`).
 * @type {string}
 */
export const ABSENCE_GROUP_FILTER = '__absences__'

/**
 * Prüft, ob ein String ein real existierendes Datum im ISO-Format (`YYYY-MM-DD`) ist.
 * Verhindert ungültige Tage wie `2026-02-31`.
 * @param {string} value Zu prüfender Datumswert
 * @returns {boolean} `true`, wenn das Datum gültig ist
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false
  const match = ISO_DATE_PATTERN.exec(value.trim())
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const check = new Date(year, month - 1, day)
  return check.getFullYear() === year && check.getMonth() === month - 1 && check.getDate() === day
}

/**
 * Verschiebt ein gültiges ISO-Datum (`YYYY-MM-DD`) lokal-zeitzonensicher um `deltaDays` Tage.
 * Gibt bei ungültiger Eingabe den Originalwert zurück.
 * @param {string} isoDate Ausgangsdatum als `YYYY-MM-DD`
 * @param {number} deltaDays Verschiebung in Tagen (z. B. -1, +1, -7, +7)
 * @returns {string} Verschobenes ISO-Datum
 */
export function shiftIsoDate(isoDate, deltaDays) {
  if (!isValidIsoDate(isoDate)) return isoDate
  const [year, month, day] = isoDate.trim().split('-').map(Number)
  return getLocalTodayIso(new Date(year, month - 1, day + deltaDays))
}

/**
 * Liefert die CSS-Farbklasse für einen Kalendereintragstyp.
 * @param {string} type Eintragstyp
 * @returns {'type-sick' | 'type-absence' | 'type-appointment' | 'type-meeting'} CSS-Klasse
 */
export function getCalendarTypeClass(type) {
  switch (type) {
    case 'Krankheitstag':
      return 'type-sick'
    case 'Fehlzeit':
      return 'type-absence'
    case 'Termin':
      return 'type-appointment'
    case 'Gespräch':
      return 'type-meeting'
    default:
      return 'type-absence'
  }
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
  return {
    year: shifted.getFullYear(),
    monthIndex: shifted.getMonth(),
  }
}

/**
 * Erzeugt ein vollständiges Monatsraster (Montag bis Sonntag, 35 oder 42 Zellen) ohne UTC-Drift.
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

/**
 * Prüft, ob ein Eintragstyp eine Fehlzeit bzw. einen Krankheitstag beschreibt.
 * @param {string} type Eintragstyp
 * @returns {boolean} `true` bei `Fehlzeit` oder `Krankheitstag`
 */
export function isAbsenceType(type) {
  return type === 'Fehlzeit' || type === 'Krankheitstag'
}

/**
 * Prüft, ob ein Eintragstyp zum gewählten Kalender-Typfilter passt.
 * Unterstützt den Gruppenfilter `ABSENCE_GROUP_FILTER` (`Fehlzeit` + `Krankheitstag`).
 * @param {string} entryType Typ des Kalendereintrags
 * @param {string} filterValue Aktiver Filterwert (`''`, `ABSENCE_GROUP_FILTER` oder konkreter Typ)
 * @returns {boolean} `true`, wenn der Eintrag angezeigt werden soll
 */
export function matchesCalendarTypeFilter(entryType, filterValue) {
  if (!filterValue) return true
  if (filterValue === ABSENCE_GROUP_FILTER) return isAbsenceType(entryType)
  return entryType === filterValue
}

/**
 * Führt kalenderrelevante Datenbank-Einträge mit dem aktuellen Tagesstatus nicht anwesender Schüler
 * zusammen, ohne doppelte Fehlzeit-Einträge für denselben Tag zu erzeugen.
 * @param {import('../api/students').Student[]} students Schülerliste
 * @param {import('../api/students').CalendarEntry[]} entries Geladene Schüler-Einträge
 * @param {string} todayIso Heutiges Datum als `YYYY-MM-DD`
 * @returns {import('../api/students').CalendarEntry[]} Zusammengeführte, sortierte Kalendereinträge
 */
export function mergeTodayAbsences(students, entries, todayIso) {
  const relevant = (Array.isArray(entries) ? entries : []).filter(
    (entry) => entry && typeof entry.date === 'string' && CALENDAR_TYPE_SET.has(entry.type),
  )

  const todayAbsenceStudentIds = new Set(
    relevant
      .filter((entry) => entry.date === todayIso && isAbsenceType(entry.type))
      .map((entry) => entry.studentId),
  )

  const combined = [...relevant]
  for (const student of Array.isArray(students) ? students : []) {
    if (!student?.status || student.status === 'anwesend') continue
    if (todayAbsenceStudentIds.has(student.id)) continue
    combined.push({
      id: -student.id,
      studentId: student.id,
      studentName: student.name,
      studentClass: student.class,
      type: student.status === 'krank' ? 'Krankheitstag' : 'Fehlzeit',
      date: todayIso,
      note: `Tagesstatus: ${student.status}`,
      isStatusFallback: true,
    })
  }

  return combined.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (TYPE_PRIORITY[a.type] ?? 99) - (TYPE_PRIORITY[b.type] ?? 99) ||
      a.studentName.localeCompare(b.studentName, 'de') ||
      a.id - b.id,
  )
}
