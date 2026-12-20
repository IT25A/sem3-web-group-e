import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createApp } from './app.ts'
import { openDb } from './db.ts'
import { seedIfEmpty } from './seed.ts'

// Standard: data/Klassenbuch.db im Repo-Root (per .gitignore ausgeschlossen); im Container via DB_FILE überschreibbar.
const dbFile = process.env.DB_FILE ?? resolve(import.meta.dirname, '../../data/Klassenbuch.db')
const port = Number(process.env.PORT) || 3000
const corsOrigins = process.env.CORS_ORIGIN?.split(',').map((origin) => origin.trim())

mkdirSync(dirname(dbFile), { recursive: true })
const db = openDb(dbFile)
if (process.env.SEED_DEMO_DATA !== 'false' && seedIfEmpty(db)) {
  console.log('Leere Datenbank mit Demo-Daten befüllt.')
}

const server = createApp(db, { corsOrigins, staticDir: process.env.STATIC_DIR, logErrors: true }).listen(
  port,
  () => {
    console.log(`SchulKompass-API läuft auf http://localhost:${port}/api (DB: ${dbFile})`)
  },
)

/** Beendet Server und Datenbank sauber (z. B. bei `docker stop`). */
function shutdown(): void {
  server.close(() => {
    db.close()
    process.exit(0)
  })
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
