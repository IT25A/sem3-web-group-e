import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type Database from 'better-sqlite3'
import type { RequestHandler } from 'express'

export type Db = Database.Database

export interface User {
  id: number
  name: string
  email: string
  subject: string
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
  if (!salt || expected.length !== 32) return false
  return timingSafeEqual(scryptSync(password, Buffer.from(salt, 'hex'), 32), expected)
}

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Prüft, ob ein String ein gültiges Kalenderdatum im Format `YYYY-MM-DD` ist. */
export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_REGEX.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

/** Prüft, ob ein String eine gültige Uhrzeit im Format `HH:MM` (24-Stunden) ist. */
export function isValidTime(value: string): boolean {
  return TIME_REGEX.test(value)
}

/** Prüft, ob ein String eine syntaktisch gültige E-Mail-Adresse ist. */
export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value)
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
    `SELECT u.id, u.name, u.email, u.subject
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
