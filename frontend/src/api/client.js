const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api'

/**
 * Steuert zentral, ob die API-Module Mock-Daten liefern (`VITE_USE_MOCK !== 'false'`).
 * @type {boolean}
 */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

/** Fehler mit HTTP-Status, damit die UI auf 401/404 etc. reagieren kann. */
export class ApiError extends Error {
  /**
   * @param {number} status HTTP-Statuscode
   * @param {string} message Fehlertext
   */
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/**
 * Zentraler fetch-Wrapper: Base-URL, JSON, Auth-Header, Fehlerbehandlung.
 * @param {string} path Pfad relativ zur Base-URL, z. B. '/students?page=1'
 * @param {{method?: string, body?: unknown, token?: string}} [options]
 * @returns {Promise<any>} geparstes JSON (oder null bei 204)
 * @throws {ApiError} bei Status >= 400
 */
export async function request(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new ApiError(res.status, res.statusText)
  return res.status === 204 ? null : res.json()
}
