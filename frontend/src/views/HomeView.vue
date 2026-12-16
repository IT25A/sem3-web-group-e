<script setup>
import { onMounted, ref } from 'vue'
import { getStudentStats } from '../api/students'

const latest = ref([])
const total = ref(0)
const absentCount = ref(0)
const loading = ref(false)
const error = ref('')

/** Lädt die Dashboard-Kennzahlen (GET /students/stats). */
async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await getStudentStats()
    total.value = res.total
    absentCount.value = res.notPresent
    latest.value = res.latest
  } catch {
    error.value = 'Übersicht konnte nicht geladen werden.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <main>
    <h1>SchulKompass</h1>
    <p>Digitale Schülerverwaltung: Schüler erfassen, filtern und Schüler-Einträge pflegen.</p>

    <p v-if="loading" role="status">Lade …</p>
    <p v-else-if="error" class="error" role="alert">{{ error }}</p>
    <template v-else>
      <section class="kpis" aria-label="Kennzahlen">
        <div class="kpi">
          <strong data-test="total">{{ total }}</strong>
          <span>Schüler gesamt</span>
        </div>
        <div class="kpi">
          <strong data-test="absent">{{ absentCount }}</strong>
          <span>heute nicht anwesend</span>
        </div>
      </section>

      <section aria-labelledby="latest-heading">
        <h2 id="latest-heading">Zuletzt angelegt</h2>
        <p v-if="!latest.length">Noch keine Schüler vorhanden.</p>
        <ul v-else>
          <li v-for="s in latest" :key="s.id">
            <RouterLink :to="`/students/${s.id}`">{{ s.name }}</RouterLink>
            ({{ s.class }})
          </li>
        </ul>
      </section>
    </template>

    <section aria-labelledby="quick-heading">
      <h2 id="quick-heading">Schnellzugriff</h2>
      <nav class="quick" aria-label="Schnellzugriff">
        <RouterLink to="/students">Alle Schüler</RouterLink>
        <RouterLink to="/students/new">+ Schüler anlegen</RouterLink>
        <RouterLink to="/saved">Gespeicherte Notizen</RouterLink>
        <RouterLink to="/stats">Statistik</RouterLink>
      </nav>
    </section>
  </main>
</template>

<style scoped>
.kpis,
.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin: 1rem 0;
}
.kpi {
  display: flex;
  flex-direction: column;
  padding: 1rem 1.5rem;
  border: 1px solid #8884;
  border-radius: 8px;
}
.kpi strong {
  font-size: 2rem;
}
.error {
  color: var(--color-error);
}
</style>
