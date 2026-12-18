import { beforeEach, describe, it, expect } from 'vitest'
import { createNote, deleteNote, listNotes, updateNote } from '../notes'

beforeEach(() => {
  localStorage.clear()
})

describe('notes storage', () => {
  it('führt vollständiges CRUD im LocalStorage aus', () => {
    expect(listNotes()).toEqual([])

    const created = createNote({
      title: 'Klassenfahrt',
      category: 'Organisatorisch',
      content: 'Einverständnisse einsammeln',
    })
    expect(created.id).toBeTruthy()
    expect(listNotes()).toHaveLength(1)

    const updated = updateNote(created.id, {
      title: 'Klassenfahrt 10a',
      category: 'Elterngespräch',
      content: 'Alle Zettel da',
    })
    expect(updated.title).toBe('Klassenfahrt 10a')
    expect(listNotes()[0].content).toBe('Alle Zettel da')

    deleteNote(created.id)
    expect(listNotes()).toEqual([])
  })

  it('liefert leeres Array bei ungültigem JSON und filtert defekte Einträge im LocalStorage', () => {
    localStorage.setItem('schulkompass.notes', '{kaputt')
    expect(listNotes()).toEqual([])

    localStorage.setItem(
      'schulkompass.notes',
      JSON.stringify([
        null,
        { id: 123, title: 'Falscher Typ' },
        { id: 'ok-1', title: 'Gültig', category: 'Unterricht', content: 'Inhalt' },
      ]),
    )
    expect(listNotes()).toHaveLength(1)
    expect(listNotes()[0].id).toBe('ok-1')
  })

  it('wirft Fehler beim Aktualisieren einer unbekannten ID', () => {
    expect(() =>
      updateNote('unbekannt', { title: 'A', category: 'Unterricht', content: 'BB' }),
    ).toThrow('Nicht gefunden')
  })
})
