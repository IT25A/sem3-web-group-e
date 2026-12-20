<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { formatApiError } from '../api/client'
import { addStudentEntry, deleteStudent, ENTRY_TYPES, getStudent } from '../api/students'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { showToast } from '../stores/toast'
import { formatDateDe, getInitials, getLocalTodayIso } from '../utils/format'

const route = useRoute()
const router = useRouter()

const student = ref(null)
const loading = ref(false)
const deleting = ref(false)
const error = ref('')
const deleteError = ref('')

const entryForm = reactive({
  type: ENTRY_TYPES[0],
  date: getLocalTodayIso(),
  note: '',
})
const savingEntry = ref(false)
const entryError = ref('')

let requestSeq = 0

const initials = computed(() => getInitials(student.value?.name, 'S'))

/** Lädt den Schüler anhand der Route-ID inkl. Einträgen. */
async function load() {
  const seq = ++requestSeq
  loading.value = true
  error.value = ''
  deleteError.value = ''
  entryError.value = ''
  entryForm.note = ''
  entryForm.date = getLocalTodayIso()
  student.value = null
  try {
    const loaded = await getStudent(route.params.id)
    if (seq !== requestSeq) return
    student.value = loaded
  } catch (err) {
    if (seq !== requestSeq) return
    error.value = formatApiError(err, 'Schüler konnte nicht geladen werden.')
  } finally {
    if (seq === requestSeq) {
      loading.value = false
    }
  }
}

/** Löscht den aktuellen Schüler nach Rückfrage und kehrt zur Liste zurück. */
async function onDelete() {
  if (!student.value || deleting.value || !confirm(`${student.value.name} wirklich löschen?`)) {
    return
  }
  deleting.value = true
  deleteError.value = ''
  try {
    const deletedName = student.value.name
    await deleteStudent(student.value.id)
    showToast(`${deletedName} wurde gelöscht.`, 'info')
    await router.push('/students')
  } catch (err) {
    deleteError.value = formatApiError(err, 'Schüler konnte nicht gelöscht werden.')
  } finally {
    deleting.value = false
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
    showToast('Schüler-Eintrag gespeichert.')
  } catch (err) {
    entryError.value = formatApiError(err, 'Eintrag konnte nicht gespeichert werden.')
  } finally {
    savingEntry.value = false
  }
}

watch(() => route.params.id, load)
onMounted(load)
</script>

<template>
  <main id="main-content">
    <LoadingSpinner v-if="loading" label="Lade Schülerprofil …" />

    <section v-else-if="error" class="card">
      <h1>Fehler</h1>
      <p class="alert alert-error" role="alert">{{ error }}</p>
      <div class="actions">
        <RouterLink to="/students" class="btn">Zurück zur Liste</RouterLink>
      </div>
    </section>

    <template v-else-if="student">
      <section class="card profile-card">
        <div class="profile-head">
          <div class="avatar" aria-hidden="true">{{ initials }}</div>
          <div>
            <h1>{{ student.name }}</h1>
            <div class="profile-meta">
              <span class="pill">Klasse {{ student.class }}</span>
              <StatusBadge :status="student.status" />
            </div>
          </div>
        </div>

        <dl class="details">
          <dt>Klasse</dt>
          <dd>{{ student.class }}</dd>
          <dt>Geburtsdatum</dt>
          <dd>{{ formatDateDe(student.birthdate) }}</dd>
          <dt>E-Mail</dt>
          <dd>{{ student.email || '–' }}</dd>
          <dt>Anwesenheit (heute)</dt>
          <dd>{{ student.status }}</dd>
        </dl>

        <p v-if="deleteError" class="alert alert-error" role="alert">{{ deleteError }}</p>

        <div class="actions">
          <RouterLink :to="`/students/${student.id}/edit`" class="btn btn-primary">
            Bearbeiten
          </RouterLink>
          <button type="button" class="btn btn-danger" :disabled="deleting" @click="onDelete">
            Löschen
          </button>
          <RouterLink to="/students" class="btn">Zurück zur Liste</RouterLink>
        </div>
      </section>

      <section
        v-if="student.absences?.length"
        class="card absences"
        aria-labelledby="absences-heading"
      >
        <h2 id="absences-heading">Fehltage im Klassenbuch</h2>
        <div class="table-wrapper">
          <table>
            <caption class="sr-only">
              Fehlzeiten von
              {{
                student.name
              }}
            </caption>
            <thead>
              <tr>
                <th scope="col">Datum</th>
                <th scope="col">Std.</th>
                <th scope="col">Fach</th>
                <th scope="col">Status</th>
                <th scope="col">Notiz</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(a, i) in student.absences"
                :key="`${a.date}-${a.period}-${i}`"
                data-test="absence-row"
              >
                <td>{{ formatDateDe(a.date) }}</td>
                <td>{{ a.period }}</td>
                <td>{{ a.subject }}</td>
                <td><StatusBadge :status="a.status" /></td>
                <td>{{ a.note || '–' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="card entries">
        <h2>Schüler-Einträge</h2>

        <p v-if="!student.entries?.length" class="empty-state">Noch keine Einträge vorhanden.</p>
        <TransitionGroup v-else name="list" tag="ul" class="entry-list">
          <li v-for="entry in student.entries" :key="entry.id" class="entry-item">
            <div class="entry-top">
              <span class="pill">{{ entry.type }}</span>
              <time :datetime="entry.date" class="entry-date">{{ formatDateDe(entry.date) }}</time>
            </div>
            <p>{{ entry.note }}</p>
          </li>
        </TransitionGroup>

        <form class="entry-form" novalidate @submit.prevent="onAddEntry">
          <h3>Neuer Eintrag</h3>
          <p v-if="entryError" class="alert alert-error" role="alert">{{ entryError }}</p>

          <div class="field">
            <label for="entry-type">Typ *</label>
            <select id="entry-type" v-model="entryForm.type">
              <option v-for="t in ENTRY_TYPES" :key="t" :value="t">{{ t }}</option>
            </select>
          </div>

          <div class="field">
            <label for="entry-date">Datum *</label>
            <input id="entry-date" v-model="entryForm.date" type="date" required />
          </div>

          <div class="field">
            <label for="entry-note">Eintrag *</label>
            <input id="entry-note" v-model="entryForm.note" type="text" minlength="2" required />
          </div>

          <div>
            <button type="submit" class="btn btn-primary" :disabled="savingEntry">
              Eintrag speichern
            </button>
          </div>
        </form>
      </section>
    </template>
  </main>
</template>

<style scoped>
.profile-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1rem;
}

.avatar {
  width: 3.1rem;
  height: 3.1rem;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 1.05rem;
  background: var(--color-accent-soft);
  color: var(--color-accent);
  border: 1px solid var(--color-border);
}

.profile-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.35rem;
}

.details {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.5rem 1.5rem;
  margin: 1rem 0;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  margin-top: 1rem;
}

.entry-list {
  list-style: none;
  padding: 0;
  margin: 0.9rem 0 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.entry-item {
  padding: 0.75rem 0.9rem;
  border-radius: var(--radius-sm);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
}

.entry-top {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 0.35rem;
}

.entry-date {
  color: var(--color-text-muted);
  font-size: 0.88rem;
}

.entry-form {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  max-width: 28rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-border);
}
</style>
