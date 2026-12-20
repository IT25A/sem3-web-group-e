import Database from 'better-sqlite3'
import type { Db } from './util.ts'

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS classes (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS students (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name      TEXT NOT NULL,
    class_id  INTEGER NOT NULL REFERENCES classes(id),
    birthdate TEXT NOT NULL,
    email     TEXT NOT NULL DEFAULT '',
    status    TEXT NOT NULL DEFAULT 'anwesend'
  );
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    subject       TEXT NOT NULL DEFAULT '',
    role          TEXT NOT NULL DEFAULT 'Lehrer',
    student_id    INTEGER REFERENCES students(id) ON DELETE SET NULL,
    password_hash TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token   TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS entries (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    type       TEXT NOT NULL,
    date       TEXT NOT NULL,
    note       TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS lessons (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id   INTEGER NOT NULL REFERENCES classes(id),
    teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    subject    TEXT NOT NULL,
    date       TEXT NOT NULL,
    period     INTEGER NOT NULL DEFAULT 1,
    topic      TEXT NOT NULL,
    homework   TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS attendance (
    lesson_id  INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    status     TEXT NOT NULL,
    note       TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (lesson_id, student_id)
  );
  CREATE TABLE IF NOT EXISTS appointments (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id   INTEGER NOT NULL REFERENCES classes(id),
    student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
    teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    date       TEXT NOT NULL,
    start_time TEXT NOT NULL DEFAULT '',
    end_time   TEXT NOT NULL DEFAULT '',
    title      TEXT NOT NULL,
    note       TEXT NOT NULL DEFAULT ''
  );
`

/**
 * Öffnet die SQLite-Datenbank (`':memory:'` für Tests) und legt fehlende Tabellen an.
 * @param file Pfad der Datenbankdatei
 */
export function openDb(file = ':memory:'): Db {
  const db = new Database(file)
  db.pragma('foreign_keys = ON')
  // lower() in SQLite kennt nur ASCII; so findet die Namenssuche auch "Özlem".
  db.function('fold', (value) => String(value ?? '').toLowerCase())
  db.exec(SCHEMA)
  return db
}
