<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { formatApiError } from '../api/client'
import { deleteStudent, getStudent } from '../api/students'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { showToast } from '../stores/toast'
import { formatDateDe, getInitials } from '../utils/format'

const route = useRoute()
const router = useRouter()

const student = ref(null)
const loading = ref(false)
const deleting = ref(false)
const error = ref('')
const deleteError = ref('')

let requestSeq = 0

const initials = computed(() => getInitials(student.value?.name, 'S'))

/** Lädt den Schüler anhand der Route-ID inkl. Fehltagen. */
async function load() {
  const seq = ++requestSeq
  loading.value = true
  error.value = ''
  deleteError.value = ''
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
</style>
