import { hashPasswordSync } from './auth.ts'
import type { Db, Role, StudentStatus } from './types.ts'

const CLASSES = ['7a', '7b', '7c', '8a', '8b', '8c', '9a', '9b', '9c', '10a', '10b', '10c']

type SeedUser = [
  name: string,
  email: string,
  subject: string,
  role: Role,
  studentId: number | null,
  password: string,
]
type SeedStudent = [name: string, cls: string, birthdate: string, email: string, status: StudentStatus]
type SeedEntry = [studentId: number, type: string, date: string, note: string]
// [Klasse, Schüler-ID (null = ganze Klasse), Art, Datum, Beginn, Ende, Titel, Notiz]
type SeedAppointment = [
  cls: string,
  studentId: number | null,
  kind: string,
  date: string,
  start: string,
  end: string,
  title: string,
  note: string,
]
type SeedLesson = [
  cls: string,
  subject: string,
  date: string,
  period: number,
  topic: string,
  homework: string,
  attendance: [studentId: number, status: StudentStatus, note: string][],
]

const USERS: SeedUser[] = [
  ['Max Mustermann', 'lehrer@schule.de', 'Mathematik', 'Lehrer', null, 'schulkompass123'],
  ['Erika Mustermann', 'sekretariat@schule.de', '', 'Sekretariat', null, 'schulkompass321'],
  ['Hans Meyer', 'schueler@schule.de', '', 'Schueler', 19, 'schulkompass'],
]

// Identisch zu den Mock-Daten des Frontends (frontend/src/api/students.js), IDs 1–18 in dieser Reihenfolge.
const STUDENTS: SeedStudent[] = [
  ['Lukas Bergmann', '7c', '2013-03-12', 'lukas.bergmann@schule.de', 'anwesend'],
  ['Emilia Richter', '10a', '2010-07-01', 'emilia.richter@schule.de', 'anwesend'],
  ['Jonas Krause', '8b', '2012-11-23', 'jonas.krause@schule.de', 'entschuldigt'],
  ['Clara Neumann', '9c', '2011-02-17', 'clara.neumann@schule.de', 'anwesend'],
  ['Felix Hartmann', '9a', '2011-03-14', 'felix.hartmann@schule.de', 'entschuldigt'],
  ['Paul Zimmermann', '7b', '2013-06-06', 'paul.zimmermann@schule.de', 'anwesend'],
  ['Maja Krüger', '10c', '2010-06-28', 'maja.krueger@schule.de', 'anwesend'],
  ['Anna Müller', '10a', '2010-12-31', 'anna.mueller@schule.de', 'anwesend'],
  ['Lukas Müller', '10b', '2010-04-19', 'lukas.mueller@schule.de', 'krank'],
  ['Jürgen Weiß', '10a', '2010-08-05', '', 'anwesend'],
  ['Özlem Kaya', '7c', '2013-05-22', 'oezlem@schule.de', 'anwesend'],
  ['Maximilian-Alexander von Hohenstein', '8b', '2012-01-30', 'maximilian@schule.de', 'anwesend'],
  ['Sophie Becker', '9a', '2011-09-14', 'sophie@schule.de', 'unentschuldigt'],
  ['Timotheus Schneider', '9c', '2011-03-08', 'tim@schule.de', 'entschuldigt'],
  ['Hannah Weber', '10c', '2010-10-11', 'hannah@schule.de', 'anwesend'],
  ['Leon Fischer', '8c', '2012-07-19', 'leon@schule.de', 'krank'],
  ['Mia Wagner', '10b', '2010-04-02', 'mia@schule.de', 'entschuldigt'],
  ['Noah Hoffmann', '9b', '2011-12-01', 'noah@schule.de', 'anwesend'],
  ['Hans Meyer', '10a', '2010-09-09', 'schueler@schule.de', 'anwesend'],
]

const ENTRIES: SeedEntry[] = [
  [1, 'Bemerkung', '2026-12-10', 'Referat sehr gut gehalten'],
  [1, 'Note', '2026-12-12', 'Mathe-Test: 2+'],
  [2, 'Fehlzeit', '2026-12-11', '1. Stunde entschuldigt'],
]

const APPOINTMENTS: SeedAppointment[] = [
  ['10a', 2, 'Elternsprechtag', '2027-01-14', '16:00', '16:20', 'Elternsprechtag Emilia Richter', 'Versetzung, Praktikum'],
  ['10a', 19, 'Elternsprechtag', '2027-01-14', '16:20', '16:40', 'Elternsprechtag Hans Meyer', 'Fehlzeiten im Dezember'],
  ['10a', 8, 'Elternsprechtag', '2027-01-14', '16:40', '17:00', 'Elternsprechtag Anna Müller', ''],
  ['10a', null, 'Klassentermin', '2027-01-21', '08:00', '', 'Klassenarbeit Mathematik', 'Quadratische Funktionen'],
  ['10a', null, 'Klassentermin', '2026-12-22', '10:00', '11:30', 'Weihnachtsfeier der Klasse', 'Raum 204'],
  ['7c', 1, 'Elternsprechtag', '2027-01-14', '17:00', '17:20', 'Elternsprechtag Lukas Bergmann', ''],
  ['7c', null, 'Klassentermin', '2027-01-28', '', '', 'Wandertag', 'Treffpunkt Schulhof'],
]

const LESSONS: SeedLesson[] = [
  ['10a', 'Mathematik', '2026-12-11', 1, 'Quadratische Funktionen', 'AB S. 45, Nr. 1–3',
    [[2, 'entschuldigt', '1. Stunde entschuldigt'], [8, 'anwesend', ''], [10, 'anwesend', ''], [19, 'krank', 'Grippe']]],
  ['10a', 'Deutsch', '2026-12-11', 2, 'Erörterung: Aufbau und Argumente', '',
    [[2, 'anwesend', ''], [8, 'anwesend', ''], [10, 'anwesend', ''], [19, 'krank', 'Grippe']]],
  ['7c', 'Mathematik', '2026-12-12', 1, 'Bruchrechnung: Addition', 'Übungsblatt 3',
    [[1, 'anwesend', ''], [11, 'anwesend', '']]],
  ['10b', 'Englisch', '2026-12-12', 3, 'Present Perfect', 'Vokabeln Unit 5',
    [[9, 'krank', 'Attest liegt vor'], [17, 'entschuldigt', 'Arzttermin']]],
  ['9a', 'Geschichte', '2026-12-14', 2, 'Industrialisierung', 'Text lesen, S. 112',
    [[5, 'entschuldigt', ''], [13, 'unentschuldigt', 'Keine Rückmeldung']]],
]

/**
 * Befüllt eine leere Datenbank mit den Demo-Daten (Klassen, Konten, Schüler, Einträge, Stunden).
 * Bestehende Daten werden nie überschrieben: Ist bereits eine Klasse oder ein Konto vorhanden, passiert nichts.
 * @param db Datenbank mit angelegtem Schema
 * @returns `true`, wenn Daten eingefügt wurden
 */
export function seedIfEmpty(db: Db): boolean {
  const { n } = db
    .prepare('SELECT (SELECT COUNT(*) FROM classes) + (SELECT COUNT(*) FROM users) AS n')
    .get() as { n: number }
  if (n > 0) return false

  const findClass = db.prepare('SELECT id FROM classes WHERE name = ?')
  const classId = (name: string) => (findClass.get(name) as { id: number }).id
  const insertClass = db.prepare('INSERT INTO classes (name) VALUES (?)')
  const insertUser = db.prepare(
    'INSERT INTO users (name, email, subject, role, class_id, student_id, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
  const insertStudent = db.prepare(
    'INSERT INTO students (name, class_id, birthdate, email, status) VALUES (?, ?, ?, ?, ?)',
  )
  const insertEntry = db.prepare(
    'INSERT INTO entries (student_id, type, date, note) VALUES (?, ?, ?, ?)',
  )
  const insertLesson = db.prepare(
    `INSERT INTO lessons (class_id, teacher_id, subject, date, period, topic, homework)
     VALUES (?, 1, ?, ?, ?, ?, ?)`,
  )
  const insertAttendance = db.prepare(
    'INSERT INTO attendance (lesson_id, student_id, status, note) VALUES (?, ?, ?, ?)',
  )

  const insertAppointment = db.prepare(
    `INSERT INTO appointments (class_id, student_id, teacher_id, kind, date, start_time, end_time, title, note)
     VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?)`,
  )
  const studentClassId = db.prepare('SELECT class_id AS id FROM students WHERE id = ?')

  db.transaction(() => {
    for (const name of CLASSES) insertClass.run(name)
    for (const [name, cls, birthdate, email, status] of STUDENTS) {
      insertStudent.run(name, classId(cls), birthdate, email, status)
    }
    for (const [name, email, subject, role, studentId, password] of USERS) {
      const cls = studentId ? (studentClassId.get(studentId) as { id: number }).id : null
      insertUser.run(name, email, subject, role, cls, studentId, hashPasswordSync(password))
    }
    for (const [studentId, type, date, note] of ENTRIES) insertEntry.run(studentId, type, date, note)
    for (const [cls, studentId, kind, date, start, end, title, note] of APPOINTMENTS) {
      insertAppointment.run(classId(cls), studentId, kind, date, start, end, title, note)
    }
    for (const [cls, subject, date, period, topic, homework, attendance] of LESSONS) {
      const lessonId = insertLesson.run(classId(cls), subject, date, period, topic, homework)
        .lastInsertRowid
      for (const [studentId, status, note] of attendance) {
        insertAttendance.run(lessonId, studentId, status, note)
      }
    }
  })()
  return true
}
