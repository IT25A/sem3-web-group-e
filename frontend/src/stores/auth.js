import { computed, reactive } from 'vue'

const STORAGE_KEY = 'schulkompass.auth'

/** @typedef {{name: string, email: string, subject: string, role: string}} AuthUser */

/**
 * Lädt eine gespeicherte Session sicher aus dem LocalStorage.
 * @returns {{user: AuthUser | null, token: string | null}}
 */
function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { user: null, token: null }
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
 * Rolle des angemeldeten Benutzers (`Lehrer`, `Sekretariat`, `Schueler`) oder `null`.
 * @type {import('vue').ComputedRef<string | null>}
 */
export const userRole = computed(() => authState.user?.role ?? null)

/**
 * `true` für Lehrkräfte: dürfen Klassenbuch, Anwesenheit und Termine bearbeiten.
 * @type {import('vue').ComputedRef<boolean>}
 */
export const isTeacher = computed(() => userRole.value === 'Lehrer')

/**
 * `true` für Lehrkräfte und Sekretariat: dürfen Klassen und Schüler pflegen.
 * @type {import('vue').ComputedRef<boolean>}
 */
export const canManageSchool = computed(
  () => userRole.value === 'Lehrer' || userRole.value === 'Sekretariat',
)

/**
 * Speichert eine gültige Benutzersitzung im State und im LocalStorage.
 * @param {{user: AuthUser, token: string}} session Sitzungsdaten aus Login/Registrierung
 */
export function setSession({ user, token }) {
  authState.user = user
  authState.token = token
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, token }))
  } catch {
    // Ignoriert Speicherfehler im privaten Browser-Modus
  }
}

/**
 * Beendet die aktuelle Benutzersitzung und entfernt sie aus dem LocalStorage.
 */
export function clearSession() {
  authState.user = null
  authState.token = null
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignoriert Speicherfehler im privaten Browser-Modus
  }
}

/**
 * Gibt das aktuelle Auth-Token oder null zurück.
 * @returns {string | null} Bearer-Token oder null
 */
export function getToken() {
  return authState.token
}
