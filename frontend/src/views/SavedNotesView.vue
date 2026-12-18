<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { createNote, deleteNote, listNotes, NOTE_CATEGORIES, updateNote } from '../storage/notes'
import { showToast } from '../stores/toast'
import { formatTimestampDe } from '../utils/format'

const notes = ref([])
const editingId = ref(null)
const validationError = ref('')
const categoryFilter = ref('')

const form = reactive({
  title: '',
  category: NOTE_CATEGORIES[0],
  content: '',
})

const filteredNotes = computed(() =>
  notes.value.filter((n) => !categoryFilter.value || n.category === categoryFilter.value),
)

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
    try {
      updateNote(editingId.value, payload)
      showToast('Notiz aktualisiert.')
    } catch {
      validationError.value = 'Notiz konnte nicht aktualisiert werden (nicht mehr vorhanden).'
      notes.value = listNotes()
      editingId.value = null
      return
    }
  } else {
    createNote(payload)
    showToast('Notiz im Browser gespeichert.')
  }
  notes.value = listNotes()
  resetForm()
}

/**
 * Lädt eine vorhandene Notiz zum Bearbeiten ins Formular.
 * @param {import('../storage/notes').LocalNote} note Zu bearbeitende Notiz
 */
function startEdit(note) {
  editingId.value = note.id
  validationError.value = ''
  form.title = note.title
  form.category = note.category
  form.content = note.content
}

/**
 * Entfernt eine Notiz aus dem LocalStorage und aktualisiert die Liste.
 * @param {string} id ID der zu löschenden Notiz
 */
function onDelete(id) {
  deleteNote(id)
  notes.value = listNotes()
  if (editingId.value === id) resetForm()
  showToast('Notiz gelöscht.', 'info')
}

onMounted(() => {
  notes.value = listNotes()
})
</script>

<template>
  <main id="main-content">
    <div class="page-header">
      <div>
        <h1>Gespeicherte Notizen</h1>
        <p class="page-subtitle">
          Lokale Merkliste und Unterrichtsnotizen (CRUD im <code>localStorage</code>).
        </p>
      </div>
    </div>

    <div class="notes-layout">
      <form class="note-form card" novalidate @submit.prevent="onSubmit">
        <h2>{{ editingId ? 'Notiz bearbeiten' : 'Neue Notiz' }}</h2>
        <p v-if="validationError" class="alert alert-error" role="alert">{{ validationError }}</p>

        <div class="field">
          <label for="note-title">Titel *</label>
          <input id="note-title" v-model="form.title" type="text" minlength="2" required />
        </div>

        <div class="field">
          <label for="note-category">Kategorie</label>
          <select id="note-category" v-model="form.category">
            <option v-for="c in NOTE_CATEGORIES" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>

        <div class="field">
          <label for="note-content">Inhalt *</label>
          <textarea
            id="note-content"
            v-model="form.content"
            rows="4"
            minlength="2"
            required
          ></textarea>
        </div>

        <div class="actions">
          <button type="submit" class="btn btn-primary">
            {{ editingId ? 'Speichern' : 'Anlegen' }}
          </button>
          <button v-if="editingId" type="button" class="btn" @click="resetForm">Abbrechen</button>
        </div>
      </form>

      <section class="notes-section card">
        <div class="notes-head">
          <h2>
            Einträge ({{
              categoryFilter ? `${filteredNotes.length} / ${notes.length}` : notes.length
            }})
          </h2>
          <div v-if="notes.length" class="filter-wrap">
            <label for="notes-filter-category" class="sr-only">Kategorie filtern</label>
            <select id="notes-filter-category" v-model="categoryFilter">
              <option value="">Alle Kategorien</option>
              <option v-for="c in NOTE_CATEGORIES" :key="c" :value="c">{{ c }}</option>
            </select>
          </div>
        </div>

        <p v-if="!notes.length" class="empty-state">Noch keine lokalen Notizen gespeichert.</p>
        <p v-else-if="!filteredNotes.length" class="empty-state">
          Keine Notizen in dieser Kategorie.
        </p>
        <TransitionGroup v-else name="list" tag="ul" class="notes-list">
          <li v-for="note in filteredNotes" :key="note.id" class="note-card">
            <div class="note-header">
              <strong>{{ note.title }}</strong>
              <span class="pill">{{ note.category }}</span>
            </div>
            <p class="note-content">{{ note.content }}</p>
            <p v-if="note.updatedAt" class="note-time">
              Aktualisiert:
              <time :datetime="note.updatedAt">{{ formatTimestampDe(note.updatedAt) }}</time>
            </p>
            <div class="actions">
              <button type="button" class="btn btn-sm" @click="startEdit(note)">Bearbeiten</button>
              <button type="button" class="btn btn-sm btn-danger" @click="onDelete(note.id)">
                Löschen
              </button>
            </div>
          </li>
        </TransitionGroup>
      </section>
    </div>
  </main>
</template>

<style scoped>
.notes-layout {
  display: grid;
  grid-template-columns: minmax(260px, 24rem) 1fr;
  gap: 1.25rem;
  align-items: start;
}

.note-form {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.notes-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.notes-list {
  list-style: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.note-card {
  border: 1px solid var(--color-border);
  background: var(--color-surface-muted);
  border-radius: var(--radius-sm);
  padding: 0.9rem;
}

.note-header {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.45rem;
}

.note-content {
  white-space: pre-wrap;
}

.note-time {
  margin-top: 0.45rem;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 0.65rem;
}

@media (max-width: 820px) {
  .notes-layout {
    grid-template-columns: 1fr;
  }
}
</style>
