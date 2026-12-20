import cors from 'cors'
import express from 'express'
import { resolve } from 'node:path'
import type { ErrorRequestHandler, Express } from 'express'
import { HttpError, notFound } from './errors.ts'
import { appointmentsRouter } from './routes/appointments.ts'
import { authRouter } from './routes/auth.ts'
import { calendarRouter } from './routes/calendar.ts'
import { classesRouter } from './routes/classes.ts'
import { lessonsRouter } from './routes/lessons.ts'
import { studentsRouter } from './routes/students.ts'
import { createStudentsRepo } from './studentsRepo.ts'
import type { Db } from './types.ts'

export interface AppOptions {
  /** Verzeichnis mit dem gebauten Frontend (`index.html`); wird dann mit SPA-Fallback ausgeliefert. */
  staticDir?: string
  /** Erlaubte Browser-Origins (CORS); Standard: Vite-Dev- und Preview-Server. */
  corsOrigins?: string[]
  /** Unerwartete Fehler auf der Konsole ausgeben (in Tests aus). */
  logErrors?: boolean
}

/**
 * Erzeugt den zentralen Error-Handler, der Fehler in das einheitliche Format
 * `{ "error": { "code", "message", "details" } }` übersetzt.
 * @param logErrors Unerwartete Fehler (HTTP 500) auf der Konsole ausgeben
 * @returns Express-Error-Middleware
 */
function createErrorHandler(logErrors: boolean): ErrorRequestHandler {
  return (err, _req, res, _next) => {
    const send = (status: number, code: string, message: string, details: string[] = []) =>
      res.status(status).json({ error: { code, message, details } })

    if (err instanceof HttpError) return send(err.status, err.code, err.message, err.details)
    // Fehler des JSON-Body-Parsers (body-parser) tragen einen `type`.
    const type = (err as { type?: string } | null)?.type
    if (type === 'entity.parse.failed') {
      return send(400, 'INVALID_JSON', 'Der Request-Body ist kein gültiges JSON.')
    }
    if (type === 'entity.too.large') return send(413, 'PAYLOAD_TOO_LARGE', 'Request-Body ist zu groß.')
    if (logErrors) console.error(err)
    return send(500, 'INTERNAL_ERROR', 'Interner Serverfehler.')
  }
}

/**
 * Baut die Express-Anwendung (REST-API unter `/api`) auf einer bestehenden Datenbank.
 * @param db Geöffnete Datenbank mit Schema
 * @param options CORS-Origins und Logging
 * @returns Express-App (ohne `listen`, damit sie in Tests ohne festen Port genutzt werden kann)
 */
export function createApp(db: Db, options: AppOptions = {}): Express {
  const app = express()
  const repo = createStudentsRepo(db)

  app.disable('x-powered-by')
  app.use(
    cors({
      origin: options.corsOrigins ?? ['http://localhost:5173', 'http://localhost:4173'],
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      exposedHeaders: ['Location'],
    }),
  )
  app.use(express.json({ limit: '100kb' }))

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })
  app.use('/api/auth', authRouter(db))
  app.use('/api/students', studentsRouter(db, repo))
  app.use('/api/classes', classesRouter(db, repo))
  app.use('/api/lessons', lessonsRouter(db))
  app.use('/api/appointments', appointmentsRouter(db))
  app.use('/api/calendar', calendarRouter(db))
  app.use('/api', () => {
    throw notFound('Endpoint nicht gefunden')
  })

  if (options.staticDir) {
    const indexFile = resolve(options.staticDir, 'index.html')
    app.use(express.static(options.staticDir))
    // SPA-Fallback: Vue-Router-Pfade (z. B. /students/3) liefern index.html.
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next()
      res.sendFile(indexFile)
    })
  }

  app.use(createErrorHandler(options.logErrors ?? false))
  return app
}
