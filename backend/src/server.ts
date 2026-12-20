import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createApp } from './app.ts'
import { openDb } from './db.ts'
import { seedIfEmpty } from './seed.ts'

// Standard: data/schulkompass.db im Repo-Root (per .gitignore ausgeschlossen); im Container via DB_FILE überschreibbar.
const dbFile = process.env.DB_FILE ?? resolve(import.meta.dirname, '../../data/schulkompass.db')
const port = Number(process.env.PORT) || 3000

mkdirSync(dirname(dbFile), { recursive: true })
const db = openDb(dbFile)
if (seedIfEmpty(db)) console.log('Leere Datenbank mit Demo-Daten befüllt.')

// Express 5 übergibt Fehler (z. B. Port belegt) an den Callback.
const server = createApp(db, process.env.STATIC_DIR).listen(port, (error?: Error) => {
  if (error) {
    console.error(`Server konnte nicht starten: ${error.message}`)
    process.exit(1)
  }
  console.log(`SchulKompass-API läuft auf http://localhost:${port}/api (DB: ${dbFile})`)
})

let closing = false

/** Beendet Server und Datenbank sauber (z. B. bei `docker stop`). */
function shutdown(): void {
  if (closing) return
  closing = true
  server.closeIdleConnections?.()
  server.close(() => {
    db.close()
    process.exit(0)
  })
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
