import { Router } from 'express'
import { checkPassword, fail, hashPassword, isValidEmail, newSession, text } from '../util.ts'
import type { Db } from '../util.ts'

interface UserRow {
  id: number
  name: string
  email: string
  subject: string
  password_hash: string
}

/** Registrierung und Login (`/api/auth`). Antwort: `{ token, user }`. */
export function authRouter(db: Db): Router {
  const router = Router()
  const byEmail = db.prepare('SELECT * FROM users WHERE email = ?')
  const session = (user: UserRow) => ({
    token: newSession(db, user.id),
    user: { name: user.name, email: user.email, subject: user.subject },
  })

  /**
   * POST /api/auth/register legt eine Lehrkraft an (Passwort als scrypt-Hash) und meldet sie an.
   * Body: `name`, `email`, `password`, `subject?`. Antwort 201 `{token, user}`; 400 bei fehlenden Feldern, 409 bei doppelter E-Mail.
   */
  router.post('/register', (req, res) => {
    const name = text(req.body?.name)
    const email = text(req.body?.email)
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    if (!name || !email || !password) fail(400, 'Name, E-Mail und Passwort sind erforderlich.')
    if (!isValidEmail(email)) fail(400, 'Bitte eine gültige E-Mail-Adresse angeben.')
    if (byEmail.get(email)) fail(409, 'E-Mail bereits registriert.')
    db.prepare('INSERT INTO users (name, email, subject, password_hash) VALUES (?, ?, ?, ?)').run(
      name,
      email,
      text(req.body?.subject),
      hashPassword(password),
    )
    res.status(201).json(session(byEmail.get(email) as UserRow))
  })

  /**
   * POST /api/auth/login: prüft E-Mail und Passwort und liefert ein neues Bearer-Token.
   * Antwort 200 `{token, user}`; 401 bei falschen Zugangsdaten.
   */
  router.post('/login', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    const user = byEmail.get(text(req.body?.email)) as UserRow | undefined
    if (!user || !checkPassword(password, user.password_hash)) {
      fail(401, 'E-Mail oder Passwort falsch.')
    }
    res.json(session(user))
  })

  return router
}
