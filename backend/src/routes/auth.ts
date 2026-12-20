import { Router } from 'express'
import { checkPassword, fail, hashPassword, newSession, text } from '../util.ts'
import type { Db } from '../util.ts'

interface UserRow {
  id: number
  name: string
  email: string
  subject: string
  role: string
  password_hash: string
  class: string | null
}

/** Registrierung und Login (`/api/auth`). Antwort: `{ token, user }`. */
export function authRouter(db: Db): Router {
  const router = Router()
  const byEmail = db.prepare(
    `SELECT u.*, c.name AS class FROM users u
     LEFT JOIN students s ON s.id = u.student_id LEFT JOIN classes c ON c.id = s.class_id
     WHERE u.email = ?`,
  )
  const session = (user: UserRow) => ({
    token: newSession(db, user.id),
    user: { name: user.name, email: user.email, subject: user.subject, role: user.role, class: user.class ?? undefined },
  })

  router.post('/register', (req, res) => {
    const name = text(req.body?.name)
    const email = text(req.body?.email)
    const password = String(req.body?.password ?? '')
    if (!name || !email || !password) fail(400, 'Name, E-Mail und Passwort sind erforderlich.')
    if (byEmail.get(email)) fail(409, 'E-Mail bereits registriert.')
    db.prepare('INSERT INTO users (name, email, subject, password_hash) VALUES (?, ?, ?, ?)').run(
      name,
      email,
      text(req.body?.subject),
      hashPassword(password),
    )
    res.status(201).json(session(byEmail.get(email) as UserRow))
  })

  router.post('/login', (req, res) => {
    const user = byEmail.get(text(req.body?.email)) as UserRow | undefined
    if (!user || !checkPassword(String(req.body?.password ?? ''), user.password_hash)) {
      fail(401, 'E-Mail oder Passwort falsch.')
    }
    res.json(session(user))
  })

  return router
}
