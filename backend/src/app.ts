import express from 'express'
import type { ErrorRequestHandler, Express } from 'express'
import { resolve } from 'node:path'
import { authRouter } from './routes/auth.ts'
import { calendarRouter } from './routes/calendar.ts'
import { classesRouter } from './routes/classes.ts'
import { lessonsRouter } from './routes/lessons.ts'
import { studentsRouter } from './routes/students.ts'
import { HttpError, fail } from './util.ts'
import type { Db } from './util.ts'

/** Fehler werden einheitlich als `{ "error": { "message": "…" } }` ausgegeben. */
const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { message: err.message } })
  } else if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { message: 'Ungültiges JSON.' } })
  } else {
    console.error(err)
    res.status(500).json({ error: { message: 'Interner Serverfehler.' } })
  }
}

/**
 * Baut die Express-App: REST-API unter `/api` und – falls `staticDir` gesetzt ist – das gebaute Frontend.
 */
export function createApp(db: Db, staticDir?: string): Express {
  const app = express()
  app.disable('x-powered-by')
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'same-origin')
    next()
  })
  app.use(express.json())

  /** GET /api/health – Lebenszeichen für Docker-Healthcheck und API-Status im Frontend. Antwort 200 `{status:'ok'}`. */
  app.get('/api/health', (_req, res) => void res.json({ status: 'ok' }))
  app.use('/api/auth', authRouter(db))
  app.use('/api/students', studentsRouter(db))
  app.use('/api/classes', classesRouter(db))
  app.use('/api/lessons', lessonsRouter(db))
  app.use('/api', calendarRouter(db))
  app.use('/api', () => fail(404, 'Endpoint nicht gefunden.'))

  if (staticDir) {
    app.use(express.static(staticDir))
    // Vue-Router-Pfade wie /students/3 liefern index.html.
    app.use((req, res, next) => (req.method === 'GET' ? res.sendFile(resolve(staticDir, 'index.html')) : next()))
  }

  app.use(errorHandler)
  return app
}
