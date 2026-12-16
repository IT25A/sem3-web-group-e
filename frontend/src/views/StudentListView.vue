<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { deleteStudent, listStudents, STUDENT_CLASSES, STUDENT_STATUSES } from '../api/students'

const LIMIT = 5

/** Filterwerte, die an GET /students gehen (3 Eigenschaften). */
const filter = reactive({ name: '', class: '', status: '' })
const page = ref(1)
const students = ref([])
const total = ref(0)
const loading = ref(false)
const error = ref('')

/** Lädt die aktuelle Seite der Schülerliste. */
async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await listStudents({ page: page.value, limit: LIMIT, ...filter })
    students.value = res.items
    total.value = res.total
  } catch {
    error.value = 'Schüler konnten nicht geladen werden.'
  } finally {
    loading.value = false
  }
}

/** Löscht einen Schüler nach Rückfrage und lädt die Liste neu. */
async function remove(student) {
  if (!confirm(`${student.name} wirklich löschen?`)) return
  error.value = ''
  try {
    await deleteStudent(student.id)
    if (students.value.length === 1 && page.value > 1) {
      page.value--
    } else {
      await load()
    }
  } catch {
    error.value = 'Schüler konnte nicht gelöscht werden.'
  }
}

const lastPage = () => Math.max(1, Math.ceil(total.value / LIMIT))

// Bei geänderten Filtern zurück auf Seite 1; bei Seitenwechsel neu laden.
watch(filter, () => (page.value === 1 ? load() : (page.value = 1)))
watch(page, load)
onMounted(load)
</script>

<template>
  <main>
    <h1>Schüler</h1>
    <RouterLink to="/students/new">+ Schüler anlegen</RouterLink>

    <form class="filters" @submit.prevent>
      <input v-model="filter.name" placeholder="Name suchen" aria-label="Name" />
      <select v-model="filter.class" aria-label="Klasse">
        <option value="">Alle Klassen</option>
        <option v-for="c in STUDENT_CLASSES" :key="c" :value="c">{{ c }}</option>
      </select>
      <select v-model="filter.status" aria-label="Anwesenheit">
        <option value="">Alle Anwesenheiten</option>
        <option v-for="st in STUDENT_STATUSES" :key="st" :value="st">{{ st }}</option>
      </select>
    </form>

    <p v-if="loading" role="status">Lade …</p>
    <p v-else-if="error" class="error" role="alert">{{ error }}</p>
    <p v-else-if="!students.length">Keine Schüler gefunden.</p>
    <table v-else>
      <caption class="sr-only">
        Schülerliste
      </caption>
      <thead>
        <tr>
          <th>Name</th>
          <th>Klasse</th>
          <th>Anwesenheit</th>
          <th>Aktionen</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="s in students" :key="s.id">
          <td>
            <RouterLink :to="`/students/${s.id}`">{{ s.name }}</RouterLink>
          </td>
          <td>{{ s.class }}</td>
          <td>{{ s.status }}</td>
          <td>
            <RouterLink :to="`/students/${s.id}/edit`">Bearbeiten</RouterLink>
            <button type="button" @click="remove(s)">Löschen</button>
          </td>
        </tr>
      </tbody>
    </table>

    <nav class="pager" aria-label="Seiten">
      <button type="button" :disabled="page <= 1" @click="page--">Zurück</button>
      <span>Seite {{ page }} / {{ lastPage() }}</span>
      <button type="button" :disabled="page >= lastPage()" @click="page++">Weiter</button>
    </nav>
  </main>
</template>

<style scoped>
.filters,
.pager {
  display: flex;
  gap: 0.5rem;
  margin: 1rem 0;
  align-items: center;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  text-align: left;
  padding: 0.4rem;
  border-bottom: 1px solid #8884;
}
.error {
  color: var(--color-error);
}
</style>
