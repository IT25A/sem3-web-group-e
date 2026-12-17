import { ref } from 'vue'

/** @typedef {{id: number, message: string, type: 'success' | 'error' | 'info'}} ToastMessage */

/**
 * Aktive Benachrichtigungen (Toasts) für Rückmeldungen in der Oberfläche.
 * @type {import('vue').Ref<ToastMessage[]>}
 */
export const toasts = ref([])

let nextId = 1

/**
 * Blendet eine kurze Statusmeldung am Bildschirmrand ein.
 * @param {string} message Anzuzeigender Meldungstext
 * @param {'success' | 'error' | 'info'} [type='success'] Meldungstyp
 * @param {number} [durationMs=3500] Anzeigedauer in Millisekunden (<= 0 für dauerhaft)
 * @returns {number} ID der erzeugten Benachrichtigung
 */
export function showToast(message, type = 'success', durationMs = 3500) {
  const id = nextId++
  toasts.value.push({ id, message, type })
  if (durationMs > 0) {
    setTimeout(() => {
      dismissToast(id)
    }, durationMs)
  }
  return id
}

/**
 * Entfernt eine einzelne Benachrichtigung anhand ihrer ID.
 * @param {number} id ID der Benachrichtigung
 */
export function dismissToast(id) {
  toasts.value = toasts.value.filter((t) => t.id !== id)
}

/**
 * Entfernt alle aktuell sichtbaren Benachrichtigungen.
 */
export function clearToasts() {
  toasts.value = []
}
