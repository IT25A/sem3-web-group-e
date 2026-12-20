import { randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { RequestHandler } from 'express'
import { HttpError } from './errors.ts'
import type { AuthUser, Db, PublicUser, Role } from './types.ts'

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>
const KEY_LENGTH = 64

/**
 * Hasht ein Passwort synchron (nur für das Seeding der Demo-Konten).
 * @param password Klartext-Passwort
 * @returns Hash im Format `salt:hash` (hex)
 */
export function hashPasswordSync(password: string): string {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${scryptSync(password, salt, KEY_LENGTH).toString('hex')}`
}

/**
 * Hasht ein Passwort mit scrypt und zufälligem Salt.
 * @param password Klartext-Passwort
 * @returns Hash im Format `salt:hash` (hex)
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const hash = await scryptAsync(password, salt, KEY_LENGTH)
  return `${salt.toString('hex')}:${hash.toString('hex')}`
}

/**
 * Prüft ein Passwort gegen einen gespeicherten scrypt-Hash (zeitkonstanter Vergleich).
 * @param password Klartext-Passwort
 * @param stored Gespeicherter Hash im Format `salt:hash`
 * @returns `true`, wenn das Passwort stimmt
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex = '', hashHex = ''] = stored.split(':')
  const expected = Buffer.from(hashHex, 'hex')
  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'), expected.length)
  return timingSafeEqual(actual, expected)
}

/**
 * Legt eine Session an und liefert das zugehörige Bearer-Token.
 * @param db Datenbank
 * @param userId ID des angemeldeten Benutzers
 * @returns Zufälliges Token (hex)
 */
export function createSession(db: Db, userId: number): string {
  const token = randomBytes(32).toString('hex')
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId)
  return token
}

/**
 * Wandelt eine Benutzerzeile in das öffentliche Profil der API um (ohne Passwort-Hash).
 * @param row Benutzerzeile (optional mit Klassenname bei Schülerkonten)
 * @returns Öffentliches Profil
 */
export function toPublicUser(
  row: Pick<PublicUser, 'name' | 'email' | 'subject' | 'role'> & { class?: string | null },
): PublicUser {
  const user: PublicUser = { name: row.name, email: row.email, subject: row.subject, role: row.role }
  return row.class ? { ...user, class: row.class } : user
}

/**
 * Erzeugt die Middleware, die `Authorization: Bearer <token>` verlangt (Sessions gelten 7 Tage).
 * @param db Datenbank
 * @param roles Erlaubte Rollen; leer = jede angemeldete Rolle
 * @returns Middleware, die bei Erfolg `req.user` setzt
 * @throws {HttpError} 401 bei fehlendem/ungültigem Token, 403 bei unzureichender Rolle
 */
export function requireAuth(db: Db, roles: readonly Role[] = []): RequestHandler {
  const findUser = db.prepare(
    `SELECT u.id, u.name, u.email, u.subject, u.role, u.student_id AS studentId
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.created_at > datetime('now', '-7 days')`,
  )
  return (req, _res, next) => {
    const match = /^Bearer (.+)$/.exec(req.get('Authorization') ?? '')
    const user = match ? (findUser.get(match[1]) as AuthUser | undefined) : undefined
    if (!user) throw new HttpError(401, 'UNAUTHORIZED', 'Nicht angemeldet.')
    if (roles.length && !roles.includes(user.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'Keine Berechtigung für diese Aktion.')
    }
    req.user = user
    next()
  }
}
