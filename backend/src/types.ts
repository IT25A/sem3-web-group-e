import type BetterSqlite3 from 'better-sqlite3'

/** SQLite-Datenbankverbindung (better-sqlite3). */
export type Db = BetterSqlite3.Database

export type StudentStatus = 'anwesend' | 'krank' | 'entschuldigt' | 'unentschuldigt'
export type EntryType = 'Fehlzeit' | 'Note' | 'Bemerkung'
export type Role = 'Lehrer' | 'Sekretariat' | 'Schueler'

export interface Student {
  id: number
  name: string
  class: string
  classId: number
  birthdate: string
  email: string
  status: StudentStatus
}

export interface StudentEntry {
  id: number
  type: EntryType
  date: string
  note: string
}

/** Fehlzeit eines Schülers aus dem Klassenbuch (Anwesenheit ≠ `anwesend`). */
export interface Absence {
  date: string
  period: number
  subject: string
  status: StudentStatus
  note: string
}

export interface StudentDetail extends Student {
  entries: StudentEntry[]
  absences: Absence[]
}

export interface Page<T> {
  items: T[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface StudentFilter {
  classId?: number
  class?: string
  name?: string
  status?: string
}

export interface StudentInput {
  name: string
  class: string
  birthdate: string
  email: string
  status: StudentStatus
}

export interface EntryInput {
  type: EntryType
  date: string
  note: string
}

export interface RegistrationInput {
  name: string
  email: string
  subject: string
  password: string
}

export interface LessonInput {
  classId: number | null
  subject: string
  date: string
  period: number
  topic: string
  homework: string
}

export interface AttendanceInput {
  studentId: number
  status: StudentStatus
  note: string
}

export interface Lesson {
  id: number
  classId: number
  className: string
  teacher: string | null
  subject: string
  date: string
  period: number
  topic: string
  homework: string
}

export interface ClassInfo {
  id: number
  name: string
  studentCount: number
}

/** Angemeldeter Benutzer, wie ihn die Auth-Middleware an `req.user` hängt. */
export interface AuthUser {
  id: number
  name: string
  email: string
  subject: string
  role: Role
  /** Verknüpfter Schülerdatensatz (nur bei Schülerkonten). */
  studentId: number | null
}

/** Öffentliches Profil in API-Antworten (ohne ID und Passwort-Hash). */
export interface PublicUser {
  name: string
  email: string
  subject: string
  role: Role
  class?: string
}

export type AppointmentKind = 'Elternsprechtag' | 'Klassentermin'

export interface AppointmentInput {
  classId: number | null
  studentId: number | null
  kind: AppointmentKind
  date: string
  startTime: string
  endTime: string
  title: string
  note: string
}

export interface Appointment {
  id: number
  classId: number
  className: string
  studentId: number | null
  studentName: string | null
  teacher: string | null
  kind: AppointmentKind
  date: string
  startTime: string
  endTime: string
  title: string
  note: string
}

/** Ein Eintrag im Kalender: Fehltag eines Schülers oder Termin (Elternsprechtag/Klassentermin). */
export interface CalendarEvent {
  id: string
  type: 'absence' | 'appointment'
  kind: 'Fehlzeit' | AppointmentKind
  date: string
  startTime: string
  endTime: string
  title: string
  note: string
  className: string
  studentId: number | null
  studentName: string | null
  /** Nur bei Fehlzeiten: Anwesenheitsstatus bzw. `null` bei manuellen Fehlzeit-Einträgen. */
  status: StudentStatus | null
  /** Nur bei Terminen: ID zum Bearbeiten/Löschen. */
  appointmentId: number | null
}
