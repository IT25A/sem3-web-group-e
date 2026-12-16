<script setup>
import { onMounted, reactive, ref } from 'vue'
import { createNote, deleteNote, listNotes, NOTE_CATEGORIES, updateNote } from '../storage/notes'

const notes = ref([])
const editingId = ref(null)
const validationError = ref('')

const form = reactive({
  title: '',
  category: NOTE_CATEGORIES[0],
  content: '',
})

/** Setzt Formularfelder und Bearbeitungsmodus zurück. */
function resetForm() {
  editingId.value = null
  validationError.value = ''
  form.title = ''
  form.category = NOTE_CATEGORIES[0]
  form.content = ''
}

/** Speichert eine neue oder bearbeitete Notiz im LocalStorage. */
function onSubmit() {
  validationError.value = ''
  const title = form.title.trim()
  const content = form.content.trim()
  if (title.length < 2) {
    validationError.value = 'Titel muss mindestens 2 Zeichen lang sein.'
    return
  }
  if (content.length < 2) {
    validationError.value = 'Inhalt muss mindestens 2 Zeichen lang sein.'
    return
  }

  const payload = { title, category: form.category, content }
  if (editingId.value) {
    updateNote(editingId.value, payload)
  } else {
    createNote(payload)
  }
  notes.value = listNotes()
  resetForm()
}

/** Lädt eine vorhandene Notiz zum Bearbeiten ins Formular. */
function startEdit(note) {
  editingId.value = note.id
  validationError.value = ''
  form.title = note.title
  form.category = note.category
  form.content = note.content
}

/** Entfernt eine Notiz aus dem LocalStorage und aktualisiert die Liste. */
function onDelete(id) {
  deleteNote(id)
  notes.value = listNotes()
  if (editingId.value === id) resetForm()
}

onMounted(() => {
  notes.value = listNotes()
})
</script>

<template>
  <main>
    <h1>Gespeicherte Notizen</h1>
    <p>Lokale Merkliste und Unterrichtsnotizen (gespeichert im Browser).</p>

    <form class="note-form" novalidate @submit.prevent="onSubmit">
      <h2>{{ editingId ? 'Notiz bearbeiten' : 'Neue Notiz' }}</h2>
      <p v-if="validationError" class="error" role="alert">{{ validationError }}</p>

      <div class="field">
        <label for="note-title">Titel *</label>
        <input id="note-title" v-model="form.title" type="text" required />
      </div>

      <div class="field">
        <label for="note-category">Kategorie</label>
        <select id="note-category" v-model="form.category">
          <option v-for="c in NOTE_CATEGORIES" :key="c" :value="c">{{ c }}</option>
        </select>
      </div>

      <div class="field">
        <label for="note-content">Inhalt *</label>
        <textarea id="note-content" v-model="form.content" rows="3" required></textarea>
      </div>

      <div class="actions">
        <button type="submit">{{ editingId ? 'Speichern' : 'Anlegen' }}</button>
        <button v-if="editingId" type="button" @click="resetForm">Abbrechen</button>
      </div>
    </form>

    <section class="notes-section">
      <h2>Einträge</h2>
      <p v-if="!notes.length">Noch keine lokalen Notizen gespeichert.</p>
      <ul v-else class="notes-list">
        <li v-for="note in notes" :key="note.id" class="note-card">
          <div class="note-header">
            <strong>{{ note.title }}</strong>
            <span class="badge">{{ note.category }}</span>
          </div>
          <p>{{ note.content }}</p>
          <div class="actions">
            <button type="button" @click="startEdit(note)">Bearbeiten</button>
            <button type="button" @click="onDelete(note.id)">Löschen</button>
          </div>
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.note-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-width: 28rem;
  margin: 1rem 0 2rem;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.field input,
.field select,
.field textarea {
  padding: 0.45rem;
  font: inherit;
}
.notes-list {
  list-style: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}
.note-card {
  border: 1px solid #8884;
  border-radius: 6px;
  padding: 0.85rem;
}
.note-header {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  margin-bottom: 0.4rem;
}
.badge {
  font-size: 0.8rem;
  padding: 0.1rem 0.45rem;
  border: 1px solid #8884;
  border-radius: 4px;
}
.actions {
  display: flex;
  gap: 0.75rem;
  margin-top: 0.5rem;
}
.error {
  color: var(--color-error);
}
</style>
