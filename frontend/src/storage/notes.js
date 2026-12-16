/**
 * Kategorien für lokale Lehrer-Notizen.
 * @type {readonly string[]}
 */
export const NOTE_CATEGORIES = ['Unterricht', 'Elterngespräch', 'Organisatorisch']

const STORAGE_KEY = 'schulkompass.notes'

/** @typedef {{id: string, title: string, category: string, content: string, updatedAt: string}} LocalNote */

/**
 * Speichert das Notizen-Array serialisiert im LocalStorage.
 * @param {LocalNote[]} notes
 */
function saveNotes(notes) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes))
}

/**
 * Liest alle gespeicherten Notizen aus dem LocalStorage.
 * @returns {LocalNote[]}
 */
export function listNotes() {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/**
 * Legt eine neue lokale Notiz im LocalStorage an.
 * @param {{title: string, category: string, content: string}} data
 * @returns {LocalNote}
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
 * @param {string} id
 * @param {{title: string, category: string, content: string}} data
 * @returns {LocalNote}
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
 * @param {string} id
 */
export function deleteNote(id) {
  const notes = listNotes().filter((n) => n.id !== id)
  saveNotes(notes)
}
