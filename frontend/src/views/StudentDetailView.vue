<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { addStudentEntry, deleteStudent, ENTRY_TYPES, getStudent } from '../api/students'

const route = useRoute()
const router = useRouter()

const student = ref(null)
const loading = ref(false)
const error = ref('')
const deleteError = ref('')

const entryForm = reactive({
  type: ENTRY_TYPES[0],
  date: new Date().toISOString().slice(0, 10),
  note: '',
})
const savingEntry = ref(false)
const entryError = ref('')

/** Lädt den Schüler anhand der Route-ID inkl. Einträgen. */
async function load() {
  loading.value = true
  error.value = ''
  deleteError.value = ''
  student.value = null
  try {
    student.value = await getStudent(route.params.id)
  } catch {
    error.value = 'Schüler konnte nicht geladen werden.'
  } finally {
    loading.value = false
  }
}

/** Löscht den aktuellen Schüler nach Rückfrage und kehrt zur Liste zurück. */
async function onDelete() {
  if (!student.value || !confirm(`${student.value.name} wirklich löschen?`)) return
  deleteError.value = ''
  try {
    await deleteStudent(student.value.id)
    await router.push('/students')
  } catch {
    deleteError.value = 'Schüler konnte nicht gelöscht werden.'
  }
}

/** Validiert und speichert einen neuen Schüler-Eintrag. */
async function onAddEntry() {
  entryError.value = ''
  if (!entryForm.date) {
    entryError.value = 'Bitte ein Datum angeben.'
    return
  }
  if (entryForm.note.trim().length < 2) {
    entryError.value = 'Eintragstext muss mindestens 2 Zeichen lang sein.'
    return
  }

  savingEntry.value = true
  try {
    const created = await addStudentEntry(student.value.id, {
      type: entryForm.type,
      date: entryForm.date,
      note: entryForm.note.trim(),
    })
    if (!student.value.entries) student.value.entries = []
    student.value.entries.push(created)
    entryForm.note = ''
  } catch {
    entryError.value = 'Eintrag konnte nicht gespeichert werden.'
  } finally {
    savingEntry.value = false
  }
}

watch(() => route.params.id, load)
onMounted(load)
</script>

<template>
  <main>
    <p v-if="loading" role="status">Lade …</p>

    <section v-else-if="error" role="alert">
      <h1>Fehler</h1>
      <p class="error" role="alert">{{ error }}</p>
      <RouterLink to="/students">Zurück zur Liste</RouterLink>
    </section>

    <template v-else-if="student">
      <h1>{{ student.name }}</h1>

      <dl class="details">
        <dt>Klasse</dt>
        <dd>{{ student.class }}</dd>
        <dt>Geburtsdatum</dt>
        <dd>{{ student.birthdate }}</dd>
        <dt>E-Mail</dt>
        <dd>{{ student.email || '–' }}</dd>
        <dt>Anwesenheit (heute)</dt>
        <dd>{{ student.status }}</dd>
      </dl>

      <p v-if="deleteError" class="error" role="alert">{{ deleteError }}</p>

      <div class="actions">
        <RouterLink :to="`/students/${student.id}/edit`">Bearbeiten</RouterLink>
        <button type="button" @click="onDelete">Löschen</button>
        <RouterLink to="/students">Zurück zur Liste</RouterLink>
      </div>

      <section class="entries">
        <h2>Schüler-Einträge</h2>

        <p v-if="!student.entries?.length">Noch keine Einträge vorhanden.</p>
        <ul v-else class="entry-list">
          <li v-for="entry in student.entries" :key="entry.id">
            <strong>{{ entry.type }}</strong> ({{ entry.date }}): {{ entry.note }}
          </li>
        </ul>

        <form class="entry-form" novalidate @submit.prevent="onAddEntry">
          <h3>Neuer Eintrag</h3>
          <p v-if="entryError" class="error" role="alert">{{ entryError }}</p>

          <div class="field">
            <label for="entry-type">Typ</label>
            <select id="entry-type" v-model="entryForm.type">
              <option v-for="t in ENTRY_TYPES" :key="t" :value="t">{{ t }}</option>
            </select>
          </div>

          <div class="field">
            <label for="entry-date">Datum</label>
            <input id="entry-date" v-model="entryForm.date" type="date" required />
          </div>

          <div class="field">
            <label for="entry-note">Eintrag</label>
            <input id="entry-note" v-model="entryForm.note" type="text" required />
          </div>

          <button type="submit" :disabled="savingEntry">Eintrag speichern</button>
        </form>
      </section>
    </template>
  </main>
</template>

<style scoped>
.details {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.4rem 1.2rem;
  margin: 1rem 0;
}
.details dt {
  font-weight: 600;
}
.actions {
  display: flex;
  gap: 1rem;
  align-items: center;
  margin: 1rem 0 2rem;
}
.entry-list {
  padding-left: 1.2rem;
  margin: 0.5rem 0 1.5rem;
}
.entry-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-width: 26rem;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.field input,
.field select {
  padding: 0.45rem;
}
.error {
  color: var(--color-error);
}
</style>
