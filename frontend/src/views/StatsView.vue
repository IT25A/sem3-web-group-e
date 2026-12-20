<script setup>
import { computed, onMounted, ref } from 'vue'
import { formatApiError } from '../api/client'
import { getStudentStats, STUDENT_CLASSES, STUDENT_STATUSES } from '../api/students'
import AbsenceCalendar from '../components/AbsenceCalendar.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { formatDecimalDe } from '../utils/format'
import { analyzeClassDistribution, computeAttendanceRate } from '../wasm/statsWasm'

const stats = ref(null)
const distribution = ref(null)
const attendance = ref(null)
const loading = ref(false)
const error = ref('')

/** Schüleranzahl je Klasse (nur Klassen mit mindestens einem Schüler). */
const perClass = computed(() =>
  STUDENT_CLASSES.map((c) => ({ label: c, count: stats.value?.perClass?.[c] ?? 0 })).filter(
    (row) => row.count > 0,
  ),
)

/** Schüleranzahl je Anwesenheitswert inklusive Prozentanteil. */
const perStatus = computed(() => {
  const total = stats.value?.total ?? 0
  return STUDENT_STATUSES.map((st) => {
    const count = stats.value?.perStatus?.[st] ?? 0
    const share = total > 0 ? Math.round((count / total) * 1000) / 10 : 0
    return { label: st, count, share }
  })
})

const maxCount = computed(() => Math.max(1, ...perClass.value.map((r) => r.count)))

/** Lädt die Auswertung (GET /students/stats) und führt die WebAssembly-Analyse aus. */
async function load() {
  loading.value = true
  error.value = ''
  try {
    stats.value = await getStudentStats()
    const counts = STUDENT_CLASSES.map((c) => stats.value?.perClass?.[c] ?? 0).filter((n) => n > 0)
    distribution.value = await analyzeClassDistribution(counts)
    attendance.value = await computeAttendanceRate({
      totalStudents: stats.value.total,
      notPresent: stats.value.notPresent,
    })
  } catch (err) {
    error.value = formatApiError(err, 'Statistik konnte nicht geladen werden.')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <main id="main-content">
    <div class="page-header">
      <div>
        <h1>Statistik</h1>
        <p class="page-subtitle">
          Klassenauswertung per WebAssembly sowie Fehlzeiten- und Terminkalender.
        </p>
      </div>
    </div>

    <LoadingSpinner v-if="loading" label="Lade Statistik und WebAssembly-Analyse …" />
    <div v-else-if="error" class="alert alert-error error-row" role="alert">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-sm" @click="load">Erneut laden</button>
    </div>
    <p v-else-if="!stats?.total" class="empty-state">Keine Daten vorhanden.</p>

    <template v-else>
      <section v-if="distribution && attendance" aria-labelledby="stats-kpi-heading">
        <h2 id="stats-kpi-heading" class="sr-only">Statistische Kennzahlen</h2>
        <div class="kpi-grid">
          <div class="kpi card">
            <span class="kpi-label">Schüler gesamt</span>
            <strong class="kpi-value">{{ stats.total }}</strong>
          </div>
          <div class="kpi card">
            <span class="kpi-label">Anwesenheitsquote</span>
            <strong class="kpi-value">{{ formatDecimalDe(attendance.attendanceRate) }} %</strong>
          </div>
          <div class="kpi card">
            <span class="kpi-label">Belegte Klassen</span>
            <strong class="kpi-value">{{ distribution.classCount }}</strong>
          </div>
          <div class="kpi card">
            <span class="kpi-label">Ø Klassengröße</span>
            <strong class="kpi-value">{{ formatDecimalDe(distribution.mean) }}</strong>
            <span class="kpi-sub">StdAbw ±{{ formatDecimalDe(distribution.stdDev) }}</span>
          </div>
          <div class="kpi card">
            <span class="kpi-label">Balance-Score</span>
            <strong class="kpi-value">{{ formatDecimalDe(distribution.balanceScore) }} %</strong>
            <span class="kpi-sub">Gini {{ formatDecimalDe(distribution.giniPercent) }} %</span>
          </div>
        </div>
      </section>

      <div class="stats-grid">
        <section class="card" aria-labelledby="class-heading">
          <div class="section-head">
            <h2 id="class-heading">Schüler pro Klasse</h2>
            <span v-if="distribution" class="pill" data-test="wasm-engine">
              Engine: {{ distribution.engine === 'wasm' ? 'WebAssembly' : 'JS-Fallback' }} ({{
                formatDecimalDe(distribution.durationMs)
              }}
              ms)
            </span>
          </div>
          <ul class="bars">
            <li v-for="row in perClass" :key="row.label" data-test="class-row">
              <span class="label">{{ row.label }}</span>
              <span class="bar-track" aria-hidden="true">
                <span class="bar" :style="{ width: `${(row.count / maxCount) * 100}%` }"></span>
              </span>
              <span class="bar-count"> {{ row.count }}<span class="sr-only"> Schüler</span> </span>
            </li>
          </ul>
        </section>

        <section class="card" aria-labelledby="status-heading">
          <h2 id="status-heading">Anwesenheit (heute)</h2>
          <div class="table-wrapper status-table">
            <table>
              <caption class="sr-only">
                Schüler pro Anwesenheitswert
              </caption>
              <thead>
                <tr>
                  <th scope="col">Anwesenheit</th>
                  <th scope="col">Anzahl</th>
                  <th scope="col">Anteil</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in perStatus" :key="row.label" data-test="status-row">
                  <td>
                    <StatusBadge :status="row.label" />
                  </td>
                  <td>{{ row.count }}</td>
                  <td>{{ formatDecimalDe(row.share) }} %</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <AbsenceCalendar />
    </template>
  </main>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 0.9rem;
}

.error-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.kpi {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.kpi-label {
  color: var(--color-text-muted);
  font-size: 0.88rem;
}

.kpi-value {
  font-size: 1.75rem;
  line-height: 1.15;
  color: var(--color-heading);
}

.kpi-sub {
  color: var(--color-text-muted);
  font-size: 0.82rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
  gap: 1.25rem;
}

.bars {
  list-style: none;
  padding: 0;
  margin-top: 0.9rem;
}

.bars li {
  display: grid;
  grid-template-columns: 3.2rem 1fr 2.2rem;
  align-items: center;
  gap: 0.6rem;
  margin: 0.45rem 0;
}

.label {
  white-space: nowrap;
  font-weight: 600;
}

.bar-track {
  background: var(--color-surface-muted);
  border-radius: 999px;
  overflow: hidden;
}

.bar {
  display: block;
  height: 0.95rem;
  background: var(--color-accent);
  border-radius: 999px;
  min-width: 6px;
  transform-origin: left center;
  animation: growBar 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.bar-count {
  text-align: right;
  font-weight: 600;
}

.status-table {
  margin-top: 0.9rem;
}

.section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
}
</style>
