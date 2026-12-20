<script setup>
import { computed, onMounted, ref } from 'vue'
import { getStudentStats } from '../api/students'
import { formatApiError } from '../api/client'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { isAuthenticated } from '../stores/auth'
import { formatDecimalDe } from '../utils/format'

const latest = ref([])
const total = ref(0)
const absentCount = ref(0)
const loading = ref(false)
const error = ref('')

const attendanceRate = computed(() => {
  if (total.value <= 0) return 0
  return Math.round(((total.value - absentCount.value) / total.value) * 1000) / 10
})

/** Lädt die Dashboard-Kennzahlen (GET /students/stats). */
async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await getStudentStats()
    total.value = res.total
    absentCount.value = res.notPresent
    latest.value = res.latest
  } catch (err) {
    error.value = formatApiError(err, 'Übersicht konnte nicht geladen werden.')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <main id="main-content">
    <section class="hero card">
      <div>
        <h1>SchulKompass</h1>
        <p class="page-subtitle">
          Digitale Schülerverwaltung für die Sekundarstufe I: Schüler erfassen, filtern und
          Schüler-Einträge zentral pflegen.
        </p>
      </div>
      <div class="hero-actions">
        <RouterLink to="/students" class="btn btn-primary">Zur Schülerliste</RouterLink>
        <RouterLink to="/students/new" class="btn">+ Schüler anlegen</RouterLink>
      </div>
    </section>

    <LoadingSpinner v-if="loading" label="Lade Übersicht …" />

    <div v-else-if="error" class="alert alert-error error-row" role="alert">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-sm" @click="load">Erneut laden</button>
    </div>

    <template v-else>
      <section aria-labelledby="home-kpi-heading">
        <h2 id="home-kpi-heading" class="sr-only">Kennzahlen</h2>
        <div class="kpis">
          <div class="kpi card">
            <span class="kpi-label">Schüler gesamt</span>
            <strong class="kpi-value" data-test="total">{{ total }}</strong>
          </div>
          <div class="kpi card">
            <span class="kpi-label">heute nicht anwesend</span>
            <strong class="kpi-value" data-test="absent">{{ absentCount }}</strong>
          </div>
          <div class="kpi card">
            <span class="kpi-label">Anwesenheitsquote</span>
            <strong class="kpi-value">{{ formatDecimalDe(attendanceRate) }} %</strong>
          </div>
        </div>
      </section>

      <section class="card" aria-labelledby="latest-heading">
        <h2 id="latest-heading">Zuletzt angelegt</h2>
        <p v-if="!latest.length" class="empty-state">Noch keine Schüler vorhanden.</p>
        <ul v-else class="latest-list">
          <li v-for="s in latest" :key="s.id" class="latest-item">
            <div class="latest-main">
              <RouterLink :to="`/students/${s.id}`">{{ s.name }}</RouterLink>
              <span class="pill">Klasse {{ s.class }}</span>
            </div>
            <StatusBadge :status="s.status" />
          </li>
        </ul>
      </section>
    </template>

    <section class="card" aria-labelledby="quick-heading">
      <h2 id="quick-heading">Schnellzugriff</h2>
      <nav class="quick" aria-label="Schnellzugriff">
        <RouterLink to="/students" class="quick-tile">
          <strong>Alle Schüler</strong>
          <span>Durchsuchen, filtern und paginieren</span>
        </RouterLink>
        <RouterLink to="/students/new" class="quick-tile">
          <strong>+ Schüler anlegen</strong>
          <span>Neuen Datensatz erfassen</span>
        </RouterLink>
        <RouterLink to="/classes" class="quick-tile">
          <strong>Klassen</strong>
          <span>Klassen und ihre Schüler verwalten</span>
        </RouterLink>
        <RouterLink v-if="isAuthenticated" to="/classbook" class="quick-tile">
          <strong>Klassenbuch</strong>
          <span>Stunden, Hausaufgaben und Anwesenheit</span>
        </RouterLink>
        <RouterLink v-if="isAuthenticated" to="/calendar" class="quick-tile">
          <strong>Kalender</strong>
          <span>Fehltage, Elternsprechtage und Klassentermine</span>
        </RouterLink>
        <RouterLink to="/saved" class="quick-tile">
          <strong>Gespeicherte Notizen</strong>
          <span>Lokale Merkliste im Browser</span>
        </RouterLink>
        <RouterLink to="/stats" class="quick-tile">
          <strong>Statistik</strong>
          <span>Klassenauswertung per WebAssembly</span>
        </RouterLink>
      </nav>
    </section>
  </main>
</template>

<style scoped>
.hero {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem 1.5rem;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.error-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 1rem;
}

.kpi {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.kpi-label {
  color: var(--color-text-muted);
  font-size: 0.9rem;
}

.kpi-value {
  font-size: 2rem;
  line-height: 1.15;
  color: var(--color-heading);
}

.latest-list {
  list-style: none;
  padding: 0;
  margin-top: 0.8rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.latest-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.6rem 0.75rem;
  border-radius: var(--radius-sm);
  background: var(--color-surface-muted);
}

.latest-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}

.quick {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 0.75rem;
  margin-top: 0.85rem;
}

.quick-tile {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.85rem 1rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background: var(--color-surface-muted);
  text-decoration: none;
  transition:
    border-color var(--transition-fast),
    background-color var(--transition-fast),
    transform var(--transition-fast);
}

.quick-tile:hover {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
  transform: translateY(-2px);
}

.quick-tile strong {
  color: var(--color-heading);
}

.quick-tile span {
  color: var(--color-text-muted);
  font-size: 0.86rem;
}
</style>
