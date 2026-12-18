<script setup>
import { computed, onMounted, ref } from 'vue'
import { formatApiError } from '../api/client'
import { getStudentStats, STUDENT_CLASSES, STUDENT_STATUSES } from '../api/students'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { formatDecimalDe } from '../utils/format'
import { analyzeClassDistribution, runAttendanceForecast } from '../wasm/statsWasm'

const stats = ref(null)
const distribution = ref(null)
const forecast = ref(null)
const schoolDays = ref(20)
const runs = ref(2500)
const loading = ref(false)
const simulating = ref(false)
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

/** Berechnet die Monte-Carlo-Anwesenheitsprognose über WebAssembly. */
async function computeForecast() {
  if (!stats.value) return
  simulating.value = true
  try {
    forecast.value = await runAttendanceForecast({
      totalStudents: stats.value.total,
      notPresent: stats.value.notPresent,
      schoolDays: schoolDays.value,
      runs: runs.value,
    })
  } catch (err) {
    error.value = formatApiError(err, 'Prognose konnte nicht berechnet werden.')
  } finally {
    simulating.value = false
  }
}

/** Lädt die Auswertung (GET /students/stats) und startet die WebAssembly-Analyse. */
async function load() {
  loading.value = true
  error.value = ''
  try {
    stats.value = await getStudentStats()
    const counts = STUDENT_CLASSES.map((c) => stats.value?.perClass?.[c] ?? 0).filter((n) => n > 0)
    distribution.value = await analyzeClassDistribution(counts)
    await computeForecast()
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
          Klassenauswertung, Anwesenheitsverteilung und WebAssembly-Prognose.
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
      <section v-if="distribution && forecast" aria-labelledby="stats-kpi-heading">
        <h2 id="stats-kpi-heading" class="sr-only">Statistische Kennzahlen</h2>
        <div class="kpi-grid">
          <div class="kpi card">
            <span class="kpi-label">Schüler gesamt</span>
            <strong class="kpi-value">{{ stats.total }}</strong>
          </div>
          <div class="kpi card">
            <span class="kpi-label">Anwesenheitsquote</span>
            <strong class="kpi-value">{{ formatDecimalDe(forecast.attendanceRate) }} %</strong>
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
          <h2 id="class-heading">Schüler pro Klasse</h2>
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

      <section v-if="forecast" class="card wasm-panel" aria-labelledby="wasm-heading">
        <div class="wasm-head">
          <div>
            <h2 id="wasm-heading">Anwesenheits-Risikoprognose (Monte-Carlo-Simulation)</h2>
            <p class="page-subtitle">
              Berechnet {{ formatDecimalDe(forecast.totalSimulatedDays) }} simulierte Schultage aus
              der aktuellen Abwesenheitsquote ({{ formatDecimalDe(forecast.absenceRate) }} %).
            </p>
          </div>
          <span class="pill" data-test="wasm-engine">
            Engine: {{ forecast.engine === 'wasm' ? 'WebAssembly' : 'JS-Fallback' }} ({{
              formatDecimalDe(forecast.durationMs)
            }}
            ms)
          </span>
        </div>

        <form class="sim-controls" @submit.prevent="computeForecast">
          <div class="field">
            <label for="sim-runs">Simulationsläufe</label>
            <select id="sim-runs" v-model.number="runs">
              <option :value="1000">1.000 Läufe</option>
              <option :value="2500">2.500 Läufe</option>
              <option :value="5000">5.000 Läufe</option>
            </select>
          </div>

          <div class="field">
            <label for="sim-days">Prognosezeitraum</label>
            <select id="sim-days" v-model.number="schoolDays">
              <option :value="5">5 Unterrichtstage (1 Woche)</option>
              <option :value="20">20 Unterrichtstage (4 Wochen)</option>
              <option :value="40">40 Unterrichtstage (8 Wochen)</option>
            </select>
          </div>

          <button type="submit" class="btn btn-primary" :disabled="simulating">
            {{ simulating ? 'Berechne …' : 'Neu berechnen' }}
          </button>
        </form>

        <div class="forecast-grid">
          <div class="forecast-metric">
            <span class="kpi-label">Erwartete tägliche Ausfälle</span>
            <strong data-test="forecast-expected">
              {{ formatDecimalDe(forecast.expectedDailyAbsent) }}
            </strong>
          </div>
          <div class="forecast-metric">
            <span class="kpi-label">95-%-Spitzenbelastung</span>
            <strong data-test="forecast-p95">{{ forecast.p95PeakAbsent }} Schüler/Tag</strong>
          </div>
          <div class="forecast-metric">
            <span class="kpi-label">Risiko kritischer Tag (&lt; 80 %)</span>
            <strong data-test="forecast-crit-day">
              {{ formatDecimalDe(forecast.criticalDayProbability) }} %
            </strong>
          </div>
          <div class="forecast-metric">
            <span class="kpi-label">Risiko im Zeitraum</span>
            <strong data-test="forecast-crit-period">
              {{ formatDecimalDe(forecast.criticalPeriodProbability) }} %
            </strong>
          </div>
          <div class="forecast-metric">
            <span class="kpi-label">Max. beobachtete Ausfälle</span>
            <strong>{{ forecast.maxObservedAbsent }}</strong>
          </div>
        </div>
      </section>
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

.wasm-panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.wasm-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
}

.sim-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.9rem;
}

.forecast-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  gap: 0.75rem;
}

.forecast-metric {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.75rem 0.9rem;
  border-radius: var(--radius-sm);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
}

.forecast-metric strong {
  font-size: 1.2rem;
  color: var(--color-heading);
}
</style>
