import { ref } from 'vue'

/**
 * LocalStorage-Schlüssel für die Theme-Einstellung.
 * @type {string}
 */
export const THEME_KEY = 'schulkompass.theme'

/**
 * Aktuell aktives Farbschema ('light' oder 'dark').
 * @type {import('vue').Ref<'light' | 'dark'>}
 */
export const currentTheme = ref('light')

/**
 * Initialisiert das Farbschema beim App-Start aus LocalStorage oder System-Präferenz.
 * @returns {'light' | 'dark'} Ermitteltes Farbschema
 */
export function initTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark') {
      currentTheme.value = saved
      document.documentElement.dataset.theme = saved
      return saved
    }
  } catch {
    // Fallback auf System-Präferenz
  }
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  currentTheme.value = prefersDark ? 'dark' : 'light'
  return currentTheme.value
}

/**
 * Übernimmt ein Farbschema ('light' | 'dark'), setzt `data-theme` und speichert es im LocalStorage.
 * @param {'light' | 'dark'} nextTheme Gewünschtes Farbschema
 * @returns {'light' | 'dark'} Aktives Farbschema
 */
export function setTheme(nextTheme) {
  const normalized = nextTheme === 'dark' ? 'dark' : 'light'
  currentTheme.value = normalized
  document.documentElement.dataset.theme = normalized
  try {
    localStorage.setItem(THEME_KEY, normalized)
  } catch {
    // Ignoriert Speicherfehler im privaten Browser-Modus
  }
  return normalized
}

/**
 * Wechselt zwischen hellem und dunklem Farbschema.
 * @returns {'light' | 'dark'} Neues aktives Farbschema
 */
export function toggleTheme() {
  return setTheme(currentTheme.value === 'dark' ? 'light' : 'dark')
}
