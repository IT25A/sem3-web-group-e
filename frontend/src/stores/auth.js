import { computed, reactive } from 'vue'

const STORAGE_KEY = 'schulkompass.auth'

/** @typedef {{name: string, email: string, subject: string, role: string}} AuthUser */

/**
 * Lädt eine gespeicherte Session sicher aus dem LocalStorage.
 * @returns {{user: AuthUser | null, token: string | null}}
 */
function loadInitialState() {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return { user: null, token: null }
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed.token === 'string' && parsed.user) {
      return { user: parsed.user, token: parsed.token }
    }
    return { user: null, token: null }
  } catch {
    return { user: null, token: null }
  }
}

/**
 * Reaktiver Authentifizierungszustand der Anwendung.
 * @type {{user: AuthUser | null, token: string | null}}
 */
export const authState = reactive(loadInitialState())

/**
 * Gibt an, ob aktuell ein Benutzer angemeldet ist.
 * @type {import('vue').ComputedRef<boolean>}
 */
export const isAuthenticated = computed(() => Boolean(authState.token))

/**
 * Speichert eine gültige Benutzersitzung im State und im LocalStorage.
 * @param {{user: AuthUser, token: string}} session
 */
export function setSession({ user, token }) {
  authState.user = user
  authState.token = token
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, token }))
}

/**
 * Beendet die aktuelle Benutzersitzung und entfernt sie aus dem LocalStorage.
 */
export function clearSession() {
  authState.user = null
  authState.token = null
  localStorage.removeItem(STORAGE_KEY)
}

/**
 * Gibt das aktuelle Auth-Token oder null zurück.
 * @returns {string | null}
 */
export function getToken() {
  return authState.token
}
