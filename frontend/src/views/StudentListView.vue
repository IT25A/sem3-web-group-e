<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { listClasses } from '../api/classes'
import { formatApiError } from '../api/client'
import { deleteStudent, listStudents, STUDENT_CLASSES, STUDENT_STATUSES } from '../api/students'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { showToast } from '../stores/toast'

const LIMIT = 5

/** Filterwerte, die an GET /students gehen (3 Eigenschaften). */
const filter = reactive({ name: '', class: '', status: '' })
const availableClasses = ref([...STUDENT_CLASSES])
const page = ref(1)
const students = ref([])
const total = ref(0)
const totalPages = ref(1)
const loading = ref(false)
const deletingId = ref(null)
const error = ref('')

let requestSeq = 0

const hasActiveFilter = computed(() => Boolean(filter.name || filter.class || filter.status))

/** Berechnet die letzte verfügbare Seitennummer. */
function lastPage() {
  return Math.max(1, totalPages.value || Math.ceil(total.value / LIMIT))
}

/** Lädt die aktuelle Seite der Schülerliste unter Berücksichtigung veralteter Requests. */
async function load() {
  const seq = ++requestSeq
  loading.value = true
  error.value = ''
  try {
    const res = await listStudents({ page: page.value, limit: LIMIT, ...filter })
    if (seq !== requestSeq) return
    const computedTotalPages = res.totalPages ?? Math.max(1, Math.ceil(res.total / LIMIT))
    total.value = res.total
    totalPages.value = Math.max(1, computedTotalPages)
    if (res.items.length === 0 && res.total > 0 && page.value > totalPages.value) {
      page.value = totalPages.value
      return
    }
    students.value = res.items
  } catch (err) {
    if (seq !== requestSeq) return
    error.value = formatApiError(err, 'Schüler konnten nicht geladen werden.')
  } finally {
    if (seq === requestSeq) {
      loading.value = false
    }
  }
}

/** Setzt alle Filterkriterien auf den Ausgangszustand zurück. */
function resetFilters() {
  filter.name = ''
  filter.class = ''
  filter.status = ''
}

/**
 * Löscht einen Schüler nach Rückfrage und lädt die Liste neu.
 * @param {import('../api/students').Student} student Zu löschender Schüler
 */
async function remove(student) {
  if (deletingId.value !== null || !confirm(`${student.name} wirklich löschen?`)) return
  deletingId.value = student.id
  error.value = ''
  try {
    await deleteStudent(student.id)
    showToast(`${student.name} wurde gelöscht.`, 'info')
    if (students.value.length === 1 && page.value > 1) {
      page.value--
    } else {
      await load()
    }
  } catch (err) {
    error.value = formatApiError(err, 'Schüler konnte nicht gelöscht werden.')
  } finally {
    deletingId.value = null
  }
}

/** Lädt die verfügbaren Klassennamen aus der API; bei Fehler bleibt die Standardliste aktiv. */
async function loadClasses() {
  try {
    const list = await listClasses()
    if (Array.isArray(list) && list.length) {
      availableClasses.value = list.map((c) => c.name)
    }
  } catch {
    // Fallback auf STUDENT_CLASSES
  }
}

// Bei geänderten Filtern zurück auf Seite 1; bei Seitenwechsel neu laden.
watch(filter, () => (page.value === 1 ? load() : (page.value = 1)))
watch(page, load)
onMounted(() => {
  loadClasses()
  load()
})
</script>

<template>
  <main id="main-content">
    <div class="page-header">
      <div>
        <h1>Schüler</h1>
        <p class="page-subtitle">{{ total }} Treffer insgesamt</p>
      </div>
      <RouterLink to="/students/new" class="btn btn-primary">+ Schüler anlegen</RouterLink>
    </div>

    <form class="filters card" aria-label="Schüler filtern" @submit.prevent>
      <div class="filter-field">
        <label for="filter-name" class="sr-only">Name</label>
        <input id="filter-name" v-model="filter.name" placeholder="Name suchen" type="search" />
      </div>

      <div class="filter-field">
        <label for="filter-class" class="sr-only">Klasse</label>
        <select id="filter-class" v-model="filter.class">
          <option value="">Alle Klassen</option>
          <option v-for="c in availableClasses" :key="c" :value="c">{{ c }}</option>
        </select>
      </div>

      <div class="filter-field">
        <label for="filter-status" class="sr-only">Anwesenheit</label>
        <select id="filter-status" v-model="filter.status">
          <option value="">Alle Anwesenheiten</option>
          <option v-for="st in STUDENT_STATUSES" :key="st" :value="st">{{ st }}</option>
        </select>
      </div>

      <button v-if="hasActiveFilter" type="button" class="btn btn-sm" @click="resetFilters">
        Filter zurücksetzen
      </button>
    </form>

    <LoadingSpinner v-if="loading" label="Lade Schülerliste …" />
    <div v-else-if="error" class="alert alert-error error-row" role="alert">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-sm" @click="load">Erneut laden</button>
    </div>
    <p v-else-if="!students.length" class="empty-state">Keine Schüler gefunden.</p>

    <div v-else class="table-wrapper">
      <table>
        <caption class="sr-only">
          Schülerliste
        </caption>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Klasse</th>
            <th scope="col">Anwesenheit</th>
            <th scope="col">Aktionen</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in students" :key="s.id">
            <td>
              <RouterLink :to="`/students/${s.id}`">{{ s.name }}</RouterLink>
            </td>
            <td>
              <span class="pill">{{ s.class }}</span>
            </td>
            <td>
              <StatusBadge :status="s.status" />
            </td>
            <td>
              <div class="row-actions">
                <RouterLink :to="`/students/${s.id}/edit`" class="btn btn-sm">
                  Bearbeiten
                </RouterLink>
                <button
                  type="button"
                  class="btn btn-sm btn-danger"
                  :disabled="deletingId === s.id"
                  @click="remove(s)"
                >
                  Löschen
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <nav class="pager" aria-label="Seiten">
      <button type="button" class="btn btn-sm" :disabled="page <= 1" @click="page--">Zurück</button>
      <span class="pager-info" aria-live="polite">Seite {{ page }} / {{ lastPage() }}</span>
      <button type="button" class="btn btn-sm" :disabled="page >= lastPage()" @click="page++">
        Weiter
      </button>
    </nav>
  </main>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
}

.filter-field {
  flex: 1 1 180px;
}

.filter-field input,
.filter-field select {
  width: 100%;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}

.error-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.pager {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  justify-content: flex-end;
}

.pager-info {
  color: var(--color-text-muted);
  font-size: 0.92rem;
}
</style>
