<script setup>
import { computed, onMounted, ref } from 'vue'
import { getStudentStats, STUDENT_CLASSES, STUDENT_STATUSES } from '../api/students'

const stats = ref(null)
const loading = ref(false)
const error = ref('')

/** Schüleranzahl je Klasse (nur Klassen mit mindestens einem Schüler). */
const perClass = computed(() =>
  STUDENT_CLASSES.map((c) => ({ label: c, count: stats.value?.perClass[c] ?? 0 })).filter(
    (row) => row.count > 0,
  ),
)

/** Schüleranzahl je Anwesenheitswert. */
const perStatus = computed(() =>
  STUDENT_STATUSES.map((st) => ({ label: st, count: stats.value?.perStatus[st] ?? 0 })),
)

const maxCount = computed(() => Math.max(1, ...perClass.value.map((r) => r.count)))

/** Lädt die Auswertung (GET /students/stats). */
async function load() {
  loading.value = true
  error.value = ''
  try {
    stats.value = await getStudentStats()
  } catch {
    error.value = 'Statistik konnte nicht geladen werden.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <main>
    <h1>Statistik</h1>

    <p v-if="loading" role="status">Lade …</p>
    <p v-else-if="error" class="error" role="alert">{{ error }}</p>
    <p v-else-if="!stats?.total">Keine Daten vorhanden.</p>
    <template v-else>
      <section aria-labelledby="class-heading">
        <h2 id="class-heading">Schüler pro Klasse</h2>
        <ul class="bars">
          <li v-for="row in perClass" :key="row.label" data-test="class-row">
            <span class="label">{{ row.label }}</span>
            <span
              class="bar"
              :style="{ width: `${(row.count / maxCount) * 100}%` }"
              role="img"
              :aria-label="`${row.count} Schüler`"
            ></span>
            <span>{{ row.count }}</span>
          </li>
        </ul>
      </section>

      <section aria-labelledby="status-heading">
        <h2 id="status-heading">Anwesenheit (heute)</h2>
        <table>
          <caption class="sr-only">
            Schüler pro Anwesenheitswert
          </caption>
          <thead>
            <tr>
              <th>Anwesenheit</th>
              <th>Anzahl</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in perStatus" :key="row.label" data-test="status-row">
              <td>{{ row.label }}</td>
              <td>{{ row.count }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>
  </main>
</template>

<style scoped>
.bars {
  list-style: none;
  padding: 0;
}
.bars li {
  display: grid;
  grid-template-columns: 3rem 1fr 2rem;
  align-items: center;
  gap: 0.5rem;
  margin: 0.3rem 0;
}
.label {
  white-space: nowrap;
}
.bar {
  display: block;
  height: 1rem;
  background: #42b883;
  border-radius: 3px;
  min-width: 4px;
}
table {
  border-collapse: collapse;
}
th,
td {
  text-align: left;
  padding: 0.4rem 1rem 0.4rem 0;
  border-bottom: 1px solid #8884;
}
.error {
  color: var(--color-error);
}
</style>
