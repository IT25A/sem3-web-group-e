import { notFound, validationError } from './errors.ts'
import type {
  Absence,
  Db,
  EntryInput,
  Page,
  Student,
  StudentDetail,
  StudentEntry,
  StudentFilter,
  StudentInput,
} from './types.ts'
import { STUDENT_STATUSES, isStatus } from './validation.ts'

const SELECT_STUDENT = `
  SELECT s.id, s.name, c.name AS class, s.class_id AS classId, s.birthdate, s.email, s.status
  FROM students s JOIN classes c ON c.id = s.class_id`

export type StudentsRepo = ReturnType<typeof createStudentsRepo>

/**
 * Erzeugt das Repository für Schüler, Schüler-Einträge und Kennzahlen (alle Zugriffe laufen über SQLite).
 * @param db Datenbank
 * @returns Repository mit Methoden `list`, `get`, `create`, `update`, `remove`, `addEntry`, `stats`, `resolveClassId`
 */
export function createStudentsRepo(db: Db) {
  const byId = db.prepare(`${SELECT_STUDENT} WHERE s.id = ?`)
  const findStudent = (id: number | bigint) => byId.get(id) as Student | undefined

  return {
    /**
     * Löst einen Klassennamen (z. B. `10a`) in die Klassen-ID auf.
     * @param name Klassenname
     * @returns Klassen-ID
     * @throws {HttpError} 400, wenn die Klasse nicht existiert
     */
    resolveClassId(name: string): number {
      const row = db.prepare('SELECT id FROM classes WHERE name = ?').get(name) as
        | { id: number }
        | undefined
      if (!row) throw validationError([`Klasse "${name}" existiert nicht.`])
      return row.id
    },

    /**
     * Paginierte Schülerliste mit kombinierbaren Filtern (Klasse, Name, Status).
     * @param filter Filter (alle optional, kombinierbar)
     * @param paging Seite (ab 1) und Seitengröße
     * @returns Seite mit Metadaten
     * @throws {HttpError} 400 bei ungültigem Status-Filter
     */
    list(filter: StudentFilter, { page, limit }: { page: number; limit: number }): Page<Student> {
      const where: string[] = []
      const params: (string | number)[] = []
      if (filter.classId) {
        where.push('s.class_id = ?')
        params.push(filter.classId)
      }
      if (filter.class) {
        where.push('c.name = ?')
        params.push(filter.class)
      }
      if (filter.status) {
        if (!isStatus(filter.status)) {
          throw validationError([`Status muss einer von ${STUDENT_STATUSES.join(', ')} sein.`])
        }
        where.push('s.status = ?')
        params.push(filter.status)
      }
      const name = filter.name?.trim().toLowerCase()
      if (name) {
        where.push('instr(fold(s.name), ?) > 0')
        params.push(name)
      }
      const clause = where.length ? ` WHERE ${where.join(' AND ')}` : ''
      const { n: total } = db
        .prepare(`SELECT COUNT(*) AS n FROM students s JOIN classes c ON c.id = s.class_id${clause}`)
        .get(...params) as { n: number }
      const items = db
        .prepare(`${SELECT_STUDENT}${clause} ORDER BY s.id LIMIT ? OFFSET ?`)
        .all(...params, limit, (page - 1) * limit) as Student[]
      return { items, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
    },

    /**
     * Lädt einen Schüler inklusive Einträgen und Fehlzeiten (aus dem Klassenbuch).
     * @param id Schüler-ID
     * @returns Schüler mit `entries` und `absences`
     * @throws {HttpError} 404, wenn der Schüler nicht existiert
     */
    get(id: number): StudentDetail {
      const student = findStudent(id)
      if (!student) throw notFound()
      const entries = db
        .prepare('SELECT id, type, date, note FROM entries WHERE student_id = ? ORDER BY date, id')
        .all(id) as StudentEntry[]
      const absences = db
        .prepare(
          `SELECT l.date, l.period, l.subject, a.status, a.note
           FROM attendance a JOIN lessons l ON l.id = a.lesson_id
           WHERE a.student_id = ? AND a.status != 'anwesend'
           ORDER BY l.date DESC, l.period`,
        )
        .all(id) as Absence[]
      return { ...student, entries, absences }
    },

    /**
     * Legt einen Schüler in einer Klasse an.
     * @param classId Klassen-ID
     * @param data Bereinigte Schülerdaten
     * @returns Neuer Schüler
     */
    create(classId: number, data: Omit<StudentInput, 'class'>): Student {
      const { lastInsertRowid } = db
        .prepare(
          'INSERT INTO students (name, class_id, birthdate, email, status) VALUES (?, ?, ?, ?, ?)',
        )
        .run(data.name, classId, data.birthdate, data.email, data.status)
      return findStudent(lastInsertRowid)!
    },

    /**
     * Ersetzt die Stammdaten eines Schülers (PUT-Semantik).
     * @param id Schüler-ID
     * @param classId Klassen-ID
     * @param data Bereinigte Schülerdaten
     * @returns Aktualisierter Schüler
     * @throws {HttpError} 404, wenn der Schüler nicht existiert
     */
    update(id: number, classId: number, data: Omit<StudentInput, 'class'>): Student {
      const { changes } = db
        .prepare(
          'UPDATE students SET name = ?, class_id = ?, birthdate = ?, email = ?, status = ? WHERE id = ?',
        )
        .run(data.name, classId, data.birthdate, data.email, data.status, id)
      if (!changes) throw notFound()
      return findStudent(id)!
    },

    /**
     * Löscht einen Schüler samt Einträgen und Anwesenheiten (ON DELETE CASCADE).
     * @param id Schüler-ID
     * @throws {HttpError} 404, wenn der Schüler nicht existiert
     */
    remove(id: number): void {
      if (!db.prepare('DELETE FROM students WHERE id = ?').run(id).changes) throw notFound()
    },

    /**
     * Legt einen Eintrag (Fehlzeit/Note/Bemerkung) für einen Schüler an.
     * @param studentId Schüler-ID
     * @param data Bereinigte Eintragsdaten
     * @returns Neuer Eintrag
     * @throws {HttpError} 404, wenn der Schüler nicht existiert
     */
    addEntry(studentId: number, data: EntryInput): StudentEntry {
      if (!findStudent(studentId)) throw notFound()
      const { lastInsertRowid } = db
        .prepare('INSERT INTO entries (student_id, type, date, note) VALUES (?, ?, ?, ?)')
        .run(studentId, data.type, data.date, data.note)
      return { id: Number(lastInsertRowid), ...data }
    },

    /**
     * Berechnet Kennzahlen für Dashboard und Statistik.
     * @returns Gesamtzahl, Nicht-Anwesende, Verteilung je Klasse/Status und die 5 neuesten Schüler
     */
    stats() {
      const perClass: Record<string, number> = {}
      const classRows = db
        .prepare(
          `SELECT c.name, COUNT(*) AS n FROM students s JOIN classes c ON c.id = s.class_id
           GROUP BY c.id ORDER BY CAST(c.name AS INTEGER), c.name`,
        )
        .all() as { name: string; n: number }[]
      for (const row of classRows) perClass[row.name] = row.n

      const perStatus: Record<string, number> = Object.fromEntries(
        STUDENT_STATUSES.map((status) => [status, 0]),
      )
      const statusRows = db
        .prepare('SELECT status, COUNT(*) AS n FROM students GROUP BY status')
        .all() as { status: string; n: number }[]
      for (const row of statusRows) perStatus[row.status] = row.n

      const total = Object.values(perClass).reduce((sum, n) => sum + n, 0)
      return {
        total,
        notPresent: total - (perStatus.anwesend ?? 0),
        perClass,
        perStatus,
        latest: db.prepare(`${SELECT_STUDENT} ORDER BY s.id DESC LIMIT 5`).all() as Student[],
      }
    },
  }
}
