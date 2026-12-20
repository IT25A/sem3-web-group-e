import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type Database from 'better-sqlite3'
import type { RequestHandler } from 'express'

export type Db = Database.Database

export interface User {
  id: number
  name: string
  email: string
  subject: string
  role: string
  studentId: number | null
}

declare global {
  namespace Express {
    interface Request {
      user?: User
    }
  }
}

/** Fehler mit HTTP-Status; der Error-Handler in app.ts macht daraus `{ error: { message } }`. */
export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Bricht die Anfrage mit Status und Meldung ab. */
export function fail(status: number, message: string): never {
  throw new HttpError(status, message)
}

/** Liefert einen getrimmten String (alles andere wird zu ''). */
export const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/** Wandelt einen URL-Parameter in eine ID um; ungültige Werte ergeben 404. */
export function idParam(value: unknown): number {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : fail(404, 'Nicht gefunden')
}

/** Hasht ein Passwort mit scrypt und zufälligem Salt (`salt:hash`). */
export function hashPassword(password: string): string {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${scryptSync(password, salt, 32).toString('hex')}`
}

/** Prüft ein Passwort gegen den gespeicherten Hash. */
export function checkPassword(password: string, stored: string): boolean {
  const [salt = '', hash = ''] = stored.split(':')
  const expected = Buffer.from(hash, 'hex')
  return timingSafeEqual(scryptSync(password, Buffer.from(salt, 'hex'), 32), expected)
}

/** Legt eine Session an und gibt das Bearer-Token zurück. */
export function newSession(db: Db, userId: number): string {
  const token = randomBytes(24).toString('hex')
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId)
  return token
}

/** Middleware: verlangt `Authorization: Bearer <token>` (sonst 401) und setzt `req.user`. */
export function requireLogin(db: Db): RequestHandler {
  const find = db.prepare(
    `SELECT u.id, u.name, u.email, u.subject, u.role, u.student_id AS studentId
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`,
  )
  return (req, _res, next) => {
    const token = /^Bearer (.+)$/.exec(req.get('Authorization') ?? '')?.[1]
    const user = token ? (find.get(token) as User | undefined) : undefined
    if (!user) fail(401, 'Nicht angemeldet.')
    req.user = user
    next()
  }
}
