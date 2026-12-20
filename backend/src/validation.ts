import { validationError } from './errors.ts'
import type {
  AppointmentInput,
  AppointmentKind,
  AttendanceInput,
  EntryInput,
  EntryType,
  LessonInput,
  RegistrationInput,
  StudentInput,
  StudentStatus,
} from './types.ts'

export const STUDENT_STATUSES: readonly StudentStatus[] = [
  'anwesend',
  'krank',
  'entschuldigt',
  'unentschuldigt',
]
export const ENTRY_TYPES: readonly EntryType[] = ['Fehlzeit', 'Note', 'Bemerkung']

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/
const CLASS_NAME_REGEX = /^\d{1,2}[a-z]$/

/**
 * Type Guard für gültige Anwesenheits-/Statuswerte.
 * @param value Zu prüfender String
 * @returns `true`, wenn der Wert ein `StudentStatus` ist
 */
export function isStatus(value: string): value is StudentStatus {
  return (STUDENT_STATUSES as readonly string[]).includes(value)
}

/**
 * Type Guard für gültige Eintragstypen.
 * @param value Zu prüfender String
 * @returns `true`, wenn der Wert ein `EntryType` ist
 */
export function isEntryType(value: string): value is EntryType {
  return (ENTRY_TYPES as readonly string[]).includes(value)
}

/**
 * Prüft, ob ein String ein existierendes Datum im Format `YYYY-MM-DD` ist.
 * @param value Zu prüfender Wert
 * @returns `true` bei gültigem ISO-Datum
 */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match = ISO_DATE_REGEX.exec(value)
  if (!match) return false
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

/**
 * Prüft, ob ein Wert eine syntaktisch gültige E-Mail-Adresse ist.
 * @param value Zu prüfender Wert
 * @returns `true` bei gültigem Format
 */
export function isEmail(value: unknown): boolean {
  return typeof value === 'string' && EMAIL_REGEX.test(value.trim())
}

/**
 * Gibt das heutige Datum in der Serverzeitzone als `YYYY-MM-DD` zurück.
 * @param now Referenzzeitpunkt
 * @returns Lokales Datum
 */
export function todayIso(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/**
 * Liefert einen nicht-leeren Query-Parameter als String; Mehrfachwerte und leere Werte ergeben `undefined`.
 * @param value Roher Wert aus `req.query`
 * @returns Getrimmter String oder `undefined`
 */
export function queryString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** Behandelt einen Request-Body als Objekt; alles andere (fehlender Body, Array, String) wird zu `{}`. */
function asRecord(body: unknown): Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {}
}

/** Entfernt Leerraum von Strings; andere Werte werden zu einem leeren String. */
function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * Validiert und normalisiert einen Schüler-Body (POST/PUT). Die Klasse wird separat aufgelöst.
 * @param body Request-Body
 * @param options `requireClass: false`, wenn die Klasse aus der URL kommt (`/classes/:id/students`)
 * @returns Bereinigte Daten
 * @throws {HttpError} 400 bei ungültigen Feldern
 */
export function parseStudent(body: unknown, { requireClass = true } = {}): StudentInput {
  const raw = asRecord(body)
  const status = clean(raw.status) || 'anwesend'
  const data = {
    name: clean(raw.name),
    class: clean(raw.class),
    birthdate: clean(raw.birthdate),
    email: clean(raw.email),
  }
  const errors: string[] = []
  if (data.name.length < 2) errors.push('Name muss mindestens 2 Zeichen lang sein.')
  if (requireClass && !data.class) errors.push('Klasse ist erforderlich.')
  if (!isIsoDate(data.birthdate)) errors.push('Geburtsdatum muss im Format YYYY-MM-DD vorliegen.')
  if (data.email && !isEmail(data.email)) errors.push('E-Mail-Adresse ist ungültig.')
  if (!isStatus(status)) {
    errors.push(`Status muss einer von ${STUDENT_STATUSES.join(', ')} sein.`)
  }
  if (errors.length || !isStatus(status)) throw validationError(errors)
  return { ...data, status }
}

/**
 * Validiert und normalisiert einen Eintrags-Body (POST /students/:id/entries).
 * @param body Request-Body
 * @returns Bereinigte Daten
 * @throws {HttpError} 400 bei ungültigen Feldern
 */
export function parseEntry(body: unknown): EntryInput {
  const raw = asRecord(body)
  const type = clean(raw.type)
  const date = clean(raw.date)
  const note = clean(raw.note)
  const errors: string[] = []
  if (!isEntryType(type)) errors.push(`Typ muss einer von ${ENTRY_TYPES.join(', ')} sein.`)
  if (!isIsoDate(date)) errors.push('Datum muss im Format YYYY-MM-DD vorliegen.')
  if (!note) errors.push('Notiz darf nicht leer sein.')
  if (errors.length || !isEntryType(type)) throw validationError(errors)
  return { type, date, note }
}

/**
 * Validiert einen Registrierungs-Body (POST /auth/register).
 * @param body Request-Body
 * @returns Bereinigte Daten
 * @throws {HttpError} 400 bei ungültigen Feldern
 */
export function parseRegistration(body: unknown): RegistrationInput {
  const raw = asRecord(body)
  const data = {
    name: clean(raw.name),
    email: clean(raw.email),
    subject: clean(raw.subject),
    password: typeof raw.password === 'string' ? raw.password : '',
  }
  const errors: string[] = []
  if (data.name.length < 2) errors.push('Name muss mindestens 2 Zeichen lang sein.')
  if (!isEmail(data.email)) errors.push('E-Mail-Adresse ist ungültig.')
  if (data.subject.length < 2) errors.push('Bitte ein Unterrichtsfach angeben.')
  if (data.password.length < 6) errors.push('Passwort muss mindestens 6 Zeichen lang sein.')
  if (errors.length) throw validationError(errors)
  return data
}

/**
 * Validiert den Body zum Anlegen einer Klasse (z. B. `7a`, `10c`).
 * @param body Request-Body
 * @returns Klassenname in Kleinschreibung
 * @throws {HttpError} 400 bei ungültigem Namen
 */
export function parseClass(body: unknown): { name: string } {
  const name = clean(asRecord(body).name).toLowerCase()
  if (!CLASS_NAME_REGEX.test(name)) {
    throw validationError(['Klassenname muss aus Jahrgang und Buchstabe bestehen (z. B. 7a, 10c).'])
  }
  return { name }
}

/**
 * Validiert Body-Felder einer Unterrichtsstunde (POST/PUT /lessons).
 * @param body Request-Body
 * @returns Bereinigte Daten; `classId` ist `null`, wenn sie fehlt
 * @throws {HttpError} 400 bei ungültigen Feldern
 */
export function parseLesson(body: unknown): LessonInput {
  const raw = asRecord(body)
  const classId = raw.classId === undefined ? null : Number(raw.classId)
  const period = raw.period === undefined ? 1 : Number(raw.period)
  const data = {
    subject: clean(raw.subject),
    date: clean(raw.date),
    topic: clean(raw.topic),
    homework: clean(raw.homework),
  }
  const errors: string[] = []
  if (classId !== null && (!Number.isInteger(classId) || classId < 1)) {
    errors.push('classId muss eine positive Ganzzahl sein.')
  }
  if (data.subject.length < 2) errors.push('Fach muss mindestens 2 Zeichen lang sein.')
  if (!isIsoDate(data.date)) errors.push('Datum muss im Format YYYY-MM-DD vorliegen.')
  if (!Number.isInteger(period) || period < 1 || period > 10) {
    errors.push('Stunde (period) muss eine Zahl zwischen 1 und 10 sein.')
  }
  if (!data.topic) errors.push('Thema darf nicht leer sein.')
  if (errors.length) throw validationError(errors)
  return { classId, period, ...data }
}

/**
 * Validiert den Body einer Anwesenheitserfassung (PUT /lessons/:id/attendance).
 * @param body Request-Body
 * @returns Bereinigte Daten
 * @throws {HttpError} 400 bei ungültigen Feldern
 */
export function parseAttendance(body: unknown): AttendanceInput {
  const raw = asRecord(body)
  const studentId = Number(raw.studentId)
  const status = clean(raw.status)
  const errors: string[] = []
  if (!Number.isInteger(studentId) || studentId < 1) {
    errors.push('studentId muss eine positive Ganzzahl sein.')
  }
  if (!isStatus(status)) errors.push(`Status muss einer von ${STUDENT_STATUSES.join(', ')} sein.`)
  if (errors.length || !isStatus(status)) throw validationError(errors)
  return { studentId, status, note: clean(raw.note) }
}

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/
export const APPOINTMENT_KINDS: readonly AppointmentKind[] = ['Elternsprechtag', 'Klassentermin']

/**
 * Validiert den Body eines Termins (POST/PUT /appointments).
 * Ein Elternsprechtag gehört immer zu einem Schüler, ein Klassentermin gilt für die ganze Klasse.
 * @param body Request-Body
 * @returns Bereinigte Daten; `classId` ist `null`, wenn sie fehlt
 * @throws {HttpError} 400 bei ungültigen Feldern
 */
export function parseAppointment(body: unknown): AppointmentInput {
  const raw = asRecord(body)
  const kind = clean(raw.kind) || 'Klassentermin'
  const classId = raw.classId === undefined ? null : Number(raw.classId)
  const studentId = raw.studentId === undefined || raw.studentId === null ? null : Number(raw.studentId)
  const data = {
    date: clean(raw.date),
    startTime: clean(raw.startTime),
    endTime: clean(raw.endTime),
    title: clean(raw.title),
    note: clean(raw.note),
  }
  const errors: string[] = []
  if (!(APPOINTMENT_KINDS as readonly string[]).includes(kind)) {
    errors.push(`Art muss einer von ${APPOINTMENT_KINDS.join(', ')} sein.`)
  }
  if (classId !== null && (!Number.isInteger(classId) || classId < 1)) {
    errors.push('classId muss eine positive Ganzzahl sein.')
  }
  if (studentId !== null && (!Number.isInteger(studentId) || studentId < 1)) {
    errors.push('studentId muss eine positive Ganzzahl sein.')
  }
  if (kind === 'Elternsprechtag' && studentId === null) {
    errors.push('Ein Elternsprechtag braucht einen Schüler (studentId).')
  }
  if (kind === 'Klassentermin' && studentId !== null) {
    errors.push('Ein Klassentermin gilt für die ganze Klasse und darf keinen Schüler enthalten.')
  }
  if (data.title.length < 2) errors.push('Titel muss mindestens 2 Zeichen lang sein.')
  if (!isIsoDate(data.date)) errors.push('Datum muss im Format YYYY-MM-DD vorliegen.')
  if (data.startTime && !TIME_REGEX.test(data.startTime)) errors.push('Beginn muss im Format HH:MM vorliegen.')
  if (data.endTime && !TIME_REGEX.test(data.endTime)) errors.push('Ende muss im Format HH:MM vorliegen.')
  if (data.endTime && !data.startTime) errors.push('Ein Ende braucht auch einen Beginn.')
  if (data.startTime && data.endTime && data.endTime < data.startTime) {
    errors.push('Das Ende darf nicht vor dem Beginn liegen.')
  }
  if (errors.length) throw validationError(errors)
  return { ...data, classId, studentId, kind: kind as AppointmentKind }
}

/**
 * Liest den optionalen Zeitraum (`from`, `to`) einer Kalenderabfrage.
 * @param query Express-Query
 * @returns Grenzen als `YYYY-MM-DD` (`undefined` = offen)
 * @throws {HttpError} 400 bei ungültigem Datum oder wenn `from` nach `to` liegt
 */
export function parseRange(query: Record<string, unknown>): { from?: string; to?: string } {
  const from = queryString(query.from)
  const to = queryString(query.to)
  const errors: string[] = []
  if (from !== undefined && !isIsoDate(from)) errors.push('from muss im Format YYYY-MM-DD vorliegen.')
  if (to !== undefined && !isIsoDate(to)) errors.push('to muss im Format YYYY-MM-DD vorliegen.')
  if (!errors.length && from && to && from > to) errors.push('from darf nicht nach to liegen.')
  if (errors.length) throw validationError(errors)
  return { from, to }
}

/**
 * Liest Pagination-Parameter aus der Query und validiert sie.
 * @param query Express-Query
 * @param defaultLimit Seitengröße, wenn `limit` fehlt
 * @returns Seite (ab 1) und Seitengröße (1–100)
 * @throws {HttpError} 400 bei ungültigen Werten
 */
export function parsePagination(
  query: Record<string, unknown>,
  defaultLimit = 10,
): { page: number; limit: number } {
  const page = query.page === undefined ? 1 : Number(query.page)
  const limit = query.limit === undefined ? defaultLimit : Number(query.limit)
  if (!Number.isInteger(page) || page < 1) throw validationError(['page muss eine Zahl ≥ 1 sein.'])
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw validationError(['limit muss eine Zahl zwischen 1 und 100 sein.'])
  }
  return { page, limit }
}
