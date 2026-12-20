import { Router } from 'express'
import { createSession, hashPassword, toPublicUser, verifyPassword } from '../auth.ts'
import { HttpError } from '../errors.ts'
import type { Db, Role } from '../types.ts'
import { parseRegistration } from '../validation.ts'

// Platzhalter-Hash, damit Login mit unbekannter E-Mail gleich lange dauert wie mit falschem Passwort.
const DUMMY_HASH = `${'00'.repeat(16)}:${'00'.repeat(64)}`

interface UserRow {
  id: number
  name: string
  email: string
  subject: string
  role: Role
  password_hash: string
  class: string | null
}

/**
 * Router für Registrierung und Login (`/api/auth`).
 * @param db Datenbank
 * @returns Konfigurierter Router
 */
export function authRouter(db: Db): Router {
  const router = Router()
  const findByEmail = db.prepare(
    `SELECT u.id, u.name, u.email, u.subject, u.role, u.password_hash, c.name AS class
     FROM users u LEFT JOIN classes c ON c.id = u.class_id WHERE u.email = ?`,
  )

  // POST /api/auth/register – legt eine Lehrkraft an und meldet sie direkt an.
  router.post('/register', async (req, res) => {
    const data = parseRegistration(req.body)
    if (findByEmail.get(data.email)) {
      throw new HttpError(409, 'EMAIL_EXISTS', 'E-Mail bereits registriert.')
    }
    const passwordHash = await hashPassword(data.password)
    const { lastInsertRowid } = db
      .prepare('INSERT INTO users (name, email, subject, role, password_hash) VALUES (?, ?, ?, ?, ?)')
      .run(data.name, data.email, data.subject, 'Lehrer', passwordHash)
    const token = createSession(db, Number(lastInsertRowid))
    res.status(201).json({ token, user: toPublicUser({ ...data, role: 'Lehrer' }) })
  })

  // POST /api/auth/login – prüft Zugangsdaten und liefert ein Bearer-Token.
  router.post('/login', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>
    const email = typeof body.email === 'string' ? body.email.trim() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const user = email ? (findByEmail.get(email) as UserRow | undefined) : undefined
    const valid = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH)
    if (!user || !valid) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'E-Mail oder Passwort falsch.')
    }
    res.json({ token: createSession(db, user.id), user: toPublicUser(user) })
  })

  return router
}
