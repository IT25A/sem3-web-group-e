import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { createApp } from '../src/app.ts'
import { openDb } from '../src/db.ts'
import { seedIfEmpty } from '../src/seed.ts'
import type { Db } from '../src/types.ts'

export interface ApiResponse {
  status: number
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any
  headers: Headers
}

export interface TestApi {
  db: Db
  baseUrl: string
  call(path: string, options?: { method?: string; body?: unknown; token?: string }): Promise<ApiResponse>
  login(email?: string, password?: string): Promise<string>
  close(): Promise<void>
}

/**
 * Startet die komplette API gegen eine frische In-Memory-Datenbank mit Demo-Daten auf einem freien Port.
 * @param options `staticDir`: optional ein Verzeichnis mit gebautem Frontend
 * @returns Hilfsobjekt zum Aufrufen der API, Anmelden und Beenden
 */
export async function startApi(options: { staticDir?: string } = {}): Promise<TestApi> {
  const db = openDb(':memory:')
  seedIfEmpty(db)
  const server = createApp(db, options).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`

  const call: TestApi['call'] = async (path, { method = 'GET', body, token } = {}) => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    })
    const text = await res.text()
    return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers }
  }

  return {
    db,
    baseUrl: base,
    call,
    async login(email = 'lehrer@schule.de', password = 'schulkompass123') {
      const res = await call('/auth/login', { method: 'POST', body: { email, password } })
      return res.body.token as string
    },
    async close() {
      server.close()
      server.closeAllConnections()
      db.close()
    },
  }
}
