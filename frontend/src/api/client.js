import { clearSession, getToken } from '../stores/auth'

// Standard: relativ, im Dev-Server leitet Vite /api an das Backend (Port 3000) weiter (siehe vite.config.js).
const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')

/** Fehler mit HTTP-Status, damit die UI auf 401/404/409 reagieren kann. */
export class ApiError extends Error {
  /**
   * @param {number} status HTTP-Statuscode
   * @param {string} message Fehlertext
   */
  constructor(status, message) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/**
 * Zentraler fetch-Wrapper: Base-URL, JSON, Auth-Header und einheitliche Fehlerbehandlung.
 * @param {string} path Pfad relativ zur Base-URL, z. B. '/students?page=1'
 * @param {{method?: string, body?: unknown, token?: string}} [options]
 * @returns {Promise<any>} Geparstes JSON (oder null bei 204 / leerer Antwort)
 * @throws {ApiError} Bei HTTP-Status >= 400
 */
export async function request(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const payload = await res.json?.().catch(() => null)
    const message = payload?.error?.message || res.statusText || `HTTP ${res.status}`
    throw new ApiError(res.status, message)
  }
  if (res.status === 204 || res.status === 205 || res.headers?.get?.('content-length') === '0') {
    return null
  }
  return res.json()
}

/**
 * Wie `request`, sendet aber automatisch das Token der angemeldeten Sitzung mit.
 * @param {string} path Pfad relativ zur Base-URL
 * @param {{method?: string, body?: unknown}} [options]
 * @returns {Promise<any>} Geparstes JSON (oder null bei 204)
 * @throws {ApiError} Bei HTTP-Status >= 400; bei 401 wird zusätzlich die Session beendet
 */
export async function authedRequest(path, options = {}) {
  try {
    return await request(path, { ...options, token: getToken() ?? undefined })
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) await endSession()
    throw err
  }
}

/** Token abgelaufen oder ungültig (z. B. nach Server-Neustart): Session löschen und zum Login leiten. */
async function endSession() {
  clearSession()
  // Dynamischer Import vermeidet eine zirkuläre Abhängigkeit (Router → Stores → Client).
  const { default: router } = await import('../router')
  const current = router.currentRoute.value
  if (current.name !== 'login')
    await router.push({ name: 'login', query: { redirect: current.fullPath } })
}

/**
 * Baut einen Query-String und lässt leere Werte weg.
 * @param {Record<string, unknown>} params Query-Parameter
 * @returns {string} z. B. `a=1&b=2` (ohne `?`)
 */
export function queryString(params) {
  return new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== '' && v != null),
  ).toString()
}

/**
 * Übersetzt einen API- oder Netzwerkfehler in eine verständliche deutsche Meldung für die UI.
 * @param {unknown} err Aufgetretener Fehler
 * @param {string} fallback Standardmeldung bei unbekannten Fehlern
 * @returns {string} Benutzerfreundliche Fehlermeldung
 */
export function formatApiError(err, fallback) {
  if (err instanceof ApiError) {
    if (err.status === 401) {
      return err.message && err.message !== 'Unauthorized'
        ? err.message
        : 'Sitzung abgelaufen oder nicht angemeldet. Bitte melden Sie sich an.'
    }
    if (err.status === 403) {
      return 'Keine Berechtigung für diese Aktion.'
    }
    if (err.status === 404) {
      return fallback || 'Der angeforderte Eintrag wurde nicht gefunden.'
    }
    if (err.status === 409) {
      return err.message || 'Eintrag existiert bereits.'
    }
    if ((err.status === 400 || err.status === 422) && err.message) {
      return err.message
    }
    if (err.status >= 500) {
      return fallback || 'Serverfehler. Bitte später erneut versuchen.'
    }
  }
  if (
    err instanceof TypeError &&
    /^(Failed to fetch|Load failed|NetworkError)/i.test(err.message)
  ) {
    return 'Server nicht erreichbar. Bitte Verbindung oder Backend prüfen.'
  }
  if (err instanceof Error && err.message && !(err instanceof ApiError)) {
    return err.message
  }
  return fallback
}
