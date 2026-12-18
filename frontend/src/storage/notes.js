/**
 * Kategorien für lokale Lehrer-Notizen.
 * @type {readonly string[]}
 */
export const NOTE_CATEGORIES = ['Unterricht', 'Elterngespräch', 'Organisatorisch']

const STORAGE_KEY = 'schulkompass.notes'

/** @typedef {{id: string, title: string, category: string, content: string, updatedAt: string}} LocalNote */

/**
 * Speichert das Notizen-Array serialisiert im LocalStorage.
 * @param {LocalNote[]} notes Zu speichernde Notizen
 */
function saveNotes(notes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes))
  } catch {
    // Ignoriert Speicherfehler im privaten Browser-Modus
  }
}

/**
 * Liest alle gespeicherten Notizen aus dem LocalStorage.
 * @returns {LocalNote[]} Liste aller gespeicherten Notizen
 */
export function listNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.title === 'string',
    )
  } catch {
    return []
  }
}

/**
 * Legt eine neue lokale Notiz im LocalStorage an.
 * @param {{title: string, category: string, content: string}} data Notizdaten
 * @returns {LocalNote} Neu angelegte Notiz
 */
export function createNote({ title, category, content }) {
  const notes = listNotes()
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`
  const note = {
    id,
    title,
    category,
    content,
    updatedAt: new Date().toISOString(),
  }
  notes.push(note)
  saveNotes(notes)
  return note
}

/**
 * Aktualisiert eine bestehende lokale Notiz im LocalStorage.
 * @param {string} id Eindeutige Notiz-ID
 * @param {{title: string, category: string, content: string}} data Aktualisierte Notizdaten
 * @returns {LocalNote} Aktualisierte Notiz
 * @throws {Error} Wenn keine Notiz mit der ID existiert
 */
export function updateNote(id, { title, category, content }) {
  const notes = listNotes()
  const index = notes.findIndex((n) => n.id === id)
  if (index < 0) throw new Error('Nicht gefunden')
  notes[index] = {
    id,
    title,
    category,
    content,
    updatedAt: new Date().toISOString(),
  }
  saveNotes(notes)
  return notes[index]
}

/**
 * Löscht eine lokale Notiz anhand ihrer ID aus dem LocalStorage.
 * @param {string} id Eindeutige Notiz-ID
 */
export function deleteNote(id) {
  const notes = listNotes().filter((n) => n.id !== id)
  saveNotes(notes)
}
