import { beforeEach, describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import SavedNotesView from '../SavedNotesView.vue'
import { createNote, listNotes } from '../../storage/notes'

beforeEach(() => {
  localStorage.clear()
})

describe('SavedNotesView', () => {
  it('legt eine neue Notiz an und zeigt sie an', async () => {
    const wrapper = mount(SavedNotesView)
    expect(wrapper.text()).toContain('Noch keine lokalen Notizen gespeichert.')

    await wrapper.find('#note-title').setValue('Elternabend')
    await wrapper.find('#note-category').setValue('Organisatorisch')
    await wrapper.find('#note-content').setValue('Raum 204 buchen')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.text()).toContain('Elternabend')
    expect(wrapper.text()).toContain('Raum 204 buchen')
    expect(listNotes()).toHaveLength(1)
  })

  it('verhindert das Speichern bei zu kurzem Titel oder Inhalt', async () => {
    const wrapper = mount(SavedNotesView)

    await wrapper.find('#note-title').setValue('A')
    await wrapper.find('#note-content').setValue('Gültiger Inhalt')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.text()).toContain('Titel muss mindestens 2 Zeichen lang sein.')
    expect(listNotes()).toHaveLength(0)

    await wrapper.find('#note-title').setValue('Gültiger Titel')
    await wrapper.find('#note-content').setValue('X')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.text()).toContain('Inhalt muss mindestens 2 Zeichen lang sein.')
    expect(listNotes()).toHaveLength(0)
  })

  it('bearbeitet eine vorhandene Notiz und aktualisiert die Anzeige', async () => {
    createNote({ title: 'Alt', category: 'Unterricht', content: 'Alter Text' })
    const wrapper = mount(SavedNotesView)
    await flushPromises()

    await wrapper.find('.note-card button').trigger('click')
    expect(wrapper.find('#note-title').element.value).toBe('Alt')

    await wrapper.find('#note-title').setValue('Neu')
    await wrapper.find('#note-content').setValue('Neuer Text')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.text()).toContain('Neu')
    expect(wrapper.text()).toContain('Neuer Text')
    expect(listNotes()[0].title).toBe('Neu')
  })

  it('löscht eine vorhandene Notiz aus Liste und LocalStorage', async () => {
    createNote({ title: 'Weg damit', category: 'Unterricht', content: 'Inhalt' })
    const wrapper = mount(SavedNotesView)
    await flushPromises()

    const buttons = wrapper.findAll('.note-card button')
    await buttons[1].trigger('click')

    expect(wrapper.text()).toContain('Noch keine lokalen Notizen gespeichert.')
    expect(listNotes()).toHaveLength(0)
  })
})
