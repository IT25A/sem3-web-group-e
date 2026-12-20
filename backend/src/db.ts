import Database from 'better-sqlite3'
import type { Db } from './types.ts'

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS classes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL UNIQUE COLLATE NOCASE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    subject       TEXT NOT NULL DEFAULT '',
    role          TEXT NOT NULL DEFAULT 'Lehrer',
    class_id      INTEGER REFERENCES classes(id) ON DELETE SET NULL,
    student_id    INTEGER REFERENCES students(id) ON DELETE SET NULL,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS students (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    class_id   INTEGER NOT NULL REFERENCES classes(id),
    birthdate  TEXT NOT NULL,
    email      TEXT NOT NULL DEFAULT '',
    status     TEXT NOT NULL DEFAULT 'anwesend',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id);

  CREATE TABLE IF NOT EXISTS entries (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    type       TEXT NOT NULL,
    date       TEXT NOT NULL,
    note       TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_entries_student ON entries(student_id);

  CREATE TABLE IF NOT EXISTS lessons (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id   INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    subject    TEXT NOT NULL,
    date       TEXT NOT NULL,
    period     INTEGER NOT NULL DEFAULT 1,
    topic      TEXT NOT NULL DEFAULT '',
    homework   TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_lessons_class_date ON lessons(class_id, date);

  CREATE TABLE IF NOT EXISTS attendance (
    lesson_id  INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    status     TEXT NOT NULL,
    note       TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (lesson_id, student_id)
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id   INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
    teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    kind       TEXT NOT NULL,
    date       TEXT NOT NULL,
    start_time TEXT NOT NULL DEFAULT '',
    end_time   TEXT NOT NULL DEFAULT '',
    title      TEXT NOT NULL,
    note       TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_appointments_class_date ON appointments(class_id, date);
`

/**
 * Öffnet (bzw. erzeugt) die SQLite-Datenbank, aktiviert Fremdschlüssel und legt das Schema an.
 * @param file Dateipfad der Datenbank oder `':memory:'` (z. B. für Tests)
 * @returns Geöffnete Datenbankverbindung
 */
export function openDb(file = ':memory:'): Db {
  const db = new Database(file)
  db.pragma('foreign_keys = ON')
  // SQLites lower() kennt nur ASCII; fold() ermöglicht Umlaute im Namensfilter (Ö → ö).
  db.function('fold', { deterministic: true }, (value: unknown) => String(value ?? '').toLowerCase())
  db.exec(SCHEMA)
  // Migration: Datenbanken aus einer früheren Version haben noch kein users.student_id.
  const userColumns = db.prepare('PRAGMA table_info(users)').all() as { name: string }[]
  if (!userColumns.some((column) => column.name === 'student_id')) {
    db.exec('ALTER TABLE users ADD COLUMN student_id INTEGER REFERENCES students(id) ON DELETE SET NULL')
  }
  return db
}
