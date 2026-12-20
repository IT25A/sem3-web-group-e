<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { createAppointment, deleteAppointment, getCalendar } from '../api/calendar'
import { listClasses, listClassStudents } from '../api/classes'
import { formatApiError } from '../api/client'
import { isTeacher, userRole } from '../stores/auth'
import { showToast } from '../stores/toast'
import {
  buildMonthGrid,
  CATEGORY_LABELS,
  categoryClass,
  eventCategory,
  formatMonthTitle,
  shiftIsoDate,
  shiftMonth,
  WEEKDAY_LABELS,
} from '../utils/calendar'
import { formatDateDe, getLocalTodayIso } from '../utils/format'
import CalendarDayPanel from './CalendarDayPanel.vue'
import LoadingSpinner from './LoadingSpinner.vue'

/** Filterwert für alle Fehltage (Kategorien `sick` und `absence`). */
const ABSENCE_GROUP = 'absences'

const todayIso = getLocalTodayIso()
const [initYear, initMonth] = todayIso.split('-').map(Number)

const events = ref([])
const classes = ref([])
const filterStudents = ref([])
const loading = ref(false)
const error = ref('')

const viewYear = ref(initYear)
const viewMonth = ref(initMonth - 1)
const selectedDate = ref(todayIso)
const typeFilter = ref('')
const classFilter = ref('')
const studentFilter = ref('')

const saving = ref(false)
const formError = ref('')
const resetCount = ref(0)
const gridRef = ref(null)

let requestSeq = 0

/** Schüler sehen nur ihre eigenen Daten und haben weder Filter noch Formular. */
const isStudentView = computed(() => userRole.value === 'Schueler')

const monthTitle = computed(() => formatMonthTitle(viewYear.value, viewMonth.value))
const monthCells = computed(() => buildMonthGrid(viewYear.value, viewMonth.value))
const activeMonthPrefix = computed(
  () => `${viewYear.value}-${String(viewMonth.value + 1).padStart(2, '0')}`,
)

/** Einträge der API samt Farbkategorie. */
const allEntries = computed(() => events.value.map((e) => ({ ...e, category: eventCategory(e) })))

/** Einträge nach dem Typfilter (Kategorie oder Gruppe aller Fehltage). */
const filteredEntries = computed(() =>
  allEntries.value.filter((e) => {
    if (!typeFilter.value) return true
    if (typeFilter.value === ABSENCE_GROUP) return e.category === 'sick' || e.category === 'absence'
    return e.category === typeFilter.value
  }),
)

const hasActiveFilter = computed(() =>
  Boolean(typeFilter.value || classFilter.value || studentFilter.value),
)

/** Gruppiert die gefilterten Einträge nach ISO-Datum (`YYYY-MM-DD`). */
const entriesByDate = computed(() => {
  const map = new Map()
  for (const entry of filteredEntries.value) {
    map.set(entry.date, [...(map.get(entry.date) ?? []), entry])
  }
  return map
})

/** Kennzahlen des angezeigten Monats (unabhängig vom Typfilter). */
const monthSummary = computed(() => {
  const summary = { sick: 0, absence: 0, appointment: 0, meeting: 0 }
  for (const entry of allEntries.value) {
    if (entry.date.startsWith(activeMonthPrefix.value)) summary[entry.category]++
  }
  return { ...summary, absences: summary.sick + summary.absence }
})

/** Einträge des ausgewählten Tages. */
const selectedDayEntries = computed(() => entriesByDate.value.get(selectedDate.value) ?? [])

/**
 * Kompaktes Chip-Label für Tageszellen: Fehltage mit Vornamen, Termine mit Titel.
 * @param {{category: string, studentName: string | null, title: string}} entry Kalendereintrag
 * @returns {string} Kurzanzeige
 */
function chipLabel(entry) {
  if (entry.category === 'sick' || entry.category === 'absence') {
    const firstName = entry.studentName?.trim().split(/\s+/)[0] ?? ''
    return `${CATEGORY_LABELS[entry.category]} · ${firstName}`
  }
  return entry.title
}

/**
 * Barrierefreier Name einer Tageszelle.
 * @param {{iso: string}} cell Tageszelle
 * @returns {string} Lesbarer Screenreader-Text
 */
function dayAriaLabel(cell) {
  const count = entriesByDate.value.get(cell.iso)?.length ?? 0
  const dateLabel = formatDateDe(cell.iso)
  if (count === 0) return `${dateLabel}, keine Einträge`
  return `${dateLabel}, ${count} ${count === 1 ? 'Eintrag' : 'Einträge'}`
}

/**
 * Schaltet den Typfilter über die Monats-Pills um.
 * @param {string} next Gewünschter Filterwert
 */
function toggleTypeFilter(next) {
  typeFilter.value = typeFilter.value === next ? '' : next
}

/** Setzt alle Filter zurück. */
function resetFilters() {
  typeFilter.value = ''
  classFilter.value = ''
  studentFilter.value = ''
}

/**
 * Springt um die angegebene Anzahl Monate.
 * @param {number} delta -1 für vorherigen, +1 für nächsten Monat
 */
function changeMonth(delta) {
  const next = shiftMonth(viewYear.value, viewMonth.value, delta)
  viewYear.value = next.year
  viewMonth.value = next.monthIndex
}

/**
 * Zeigt den Monat eines ISO-Datums an.
 * @param {string} isoDate ISO-Datum (`YYYY-MM-DD`)
 */
function syncMonthToDate(isoDate) {
  const [year, month] = isoDate.split('-').map(Number)
  viewYear.value = year
  viewMonth.value = month - 1
}

/** Springt auf den heutigen Tag. */
function goToToday() {
  selectedDate.value = todayIso
  syncMonthToDate(todayIso)
}

/**
 * Wählt einen Tag aus; Randtage anderer Monate wechseln den Monat.
 * @param {{iso: string, inCurrentMonth: boolean}} cell Tageszelle
 */
function selectDay(cell) {
  selectedDate.value = cell.iso
  if (!cell.inCurrentMonth) syncMonthToDate(cell.iso)
}

/**
 * Tastaturnavigation im Raster (Pfeiltasten, Bild auf/ab).
 * @param {KeyboardEvent} event Tastaturereignis
 * @param {{iso: string}} cell Fokussierte Tageszelle
 */
async function onDayKeydown(event, cell) {
  const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
  let targetIso
  if (event.key in steps) {
    targetIso = shiftIsoDate(cell.iso, steps[event.key])
  } else if (event.key === 'PageUp' || event.key === 'PageDown') {
    const [y, m, d] = cell.iso.split('-').map(Number)
    const next = shiftMonth(y, m - 1, event.key === 'PageUp' ? -1 : 1)
    const maxDay = new Date(next.year, next.monthIndex + 1, 0).getDate()
    targetIso = getLocalTodayIso(new Date(next.year, next.monthIndex, Math.min(d, maxDay)))
  } else {
    return
  }
  event.preventDefault()
  selectedDate.value = targetIso
  syncMonthToDate(targetIso)
  await nextTick()
  gridRef.value?.querySelector(`[data-date="${targetIso}"]`)?.focus()
}

/** Lädt die Einträge des sichtbaren Rasters (GET /calendar); veraltete Antworten werden verworfen. */
async function load() {
  const seq = ++requestSeq
  loading.value = true
  error.value = ''
  const cells = monthCells.value
  try {
    const res = await getCalendar({
      classId: classFilter.value,
      studentId: studentFilter.value,
      from: cells[0].iso,
      to: cells.at(-1).iso,
    })
    if (seq === requestSeq) events.value = res.events
  } catch (err) {
    if (seq !== requestSeq) return
    events.value = []
    error.value = formatApiError(err, 'Kalender konnte nicht geladen werden.')
  } finally {
    if (seq === requestSeq) loading.value = false
  }
}

/**
 * Legt einen Termin an (POST /appointments) und zeigt ihn direkt an.
 * @param {{classId: number, studentId: number | null, date: string, startTime: string, endTime: string, title: string, note: string}} payload Formulardaten
 */
async function onCreate(payload) {
  formError.value = ''
  saving.value = true
  try {
    await createAppointment(payload)
    showToast('Termin wurde angelegt.')
    selectedDate.value = payload.date
    syncMonthToDate(payload.date)
    resetCount.value++
    await load()
  } catch (err) {
    formError.value = formatApiError(err, 'Termin konnte nicht gespeichert werden.')
  } finally {
    saving.value = false
  }
}

/**
 * Löscht einen Termin nach Rückfrage (DELETE /appointments/:id).
 * @param {{title: string, appointmentId: number}} entry Termin aus der Tagesliste
 */
async function onDelete(entry) {
  if (!confirm(`„${entry.title}“ wirklich löschen?`)) return
  try {
    await deleteAppointment(entry.appointmentId)
    showToast('Termin wurde gelöscht.')
    await load()
  } catch (err) {
    showToast(formatApiError(err, 'Termin konnte nicht gelöscht werden.'), 'error')
  }
}

watch([viewYear, viewMonth, classFilter, studentFilter], load)
watch(classFilter, async (classId) => {
  studentFilter.value = ''
  try {
    filterStudents.value = classId ? (await listClassStudents(classId, { limit: 100 })).items : []
  } catch {
    filterStudents.value = []
  }
})

onMounted(async () => {
  if (!isStudentView.value) {
    try {
      classes.value = await listClasses()
    } catch (err) {
      error.value = formatApiError(err, 'Klassen konnten nicht geladen werden.')
    }
  }
  await load()
})
</script>

<template>
  <section class="card calendar-panel" aria-labelledby="calendar-heading">
    <div class="calendar-head">
      <div>
        <h2 id="calendar-heading">Fehltage &amp; Termine</h2>
        <p class="page-subtitle" data-test="calendar-subtitle">
          <template v-if="isStudentView">
            Deine Fehltage, deine Elternsprechtage und die Klassentermine deiner Klasse.
          </template>
          <template v-else>
            Fehltage aus dem Klassenbuch sowie Elternsprechtage und Klassentermine.
          </template>
        </p>
      </div>
      <div class="calendar-nav">
        <button
          type="button"
          class="btn btn-sm"
          aria-label="Vorheriger Monat"
          data-test="cal-prev"
          @click="changeMonth(-1)"
        >
          ← Zurück
        </button>
        <strong class="month-title" aria-live="polite" data-test="cal-month">
          {{ monthTitle }}
        </strong>
        <button
          type="button"
          class="btn btn-sm"
          aria-label="Nächster Monat"
          data-test="cal-next"
          @click="changeMonth(1)"
        >
          Weiter →
        </button>
        <button type="button" class="btn btn-sm" data-test="cal-today" @click="goToToday">
          Heute
        </button>
      </div>
    </div>

    <div v-if="error" class="alert alert-error error-row" role="alert">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-sm" @click="load">Erneut laden</button>
    </div>

    <div class="summary-row" role="group" aria-label="Monatsübersicht und Schnellfilter">
      <button
        type="button"
        class="summary-pill pill"
        :class="{ active: typeFilter === ABSENCE_GROUP }"
        :aria-pressed="typeFilter === ABSENCE_GROUP"
        data-test="sum-absences"
        @click="toggleTypeFilter(ABSENCE_GROUP)"
      >
        Fehltage gesamt: <strong>{{ monthSummary.absences }}</strong>
      </button>
      <button
        v-for="category in ['sick', 'absence', 'appointment', 'meeting']"
        :key="category"
        type="button"
        class="summary-pill summary-chip"
        :class="[categoryClass(category), { active: typeFilter === category }]"
        :aria-pressed="typeFilter === category"
        :data-test="`sum-${category}`"
        @click="toggleTypeFilter(category)"
      >
        {{ CATEGORY_LABELS[category] }}: <strong>{{ monthSummary[category] }}</strong>
      </button>
    </div>

    <div v-if="!isStudentView" class="calendar-filters">
      <div class="field">
        <label for="cal-filter-type">Eintragstyp filtern</label>
        <select id="cal-filter-type" v-model="typeFilter">
          <option value="">Alle Typen</option>
          <option :value="ABSENCE_GROUP">Alle Fehltage (Krank + Fehlzeit)</option>
          <option v-for="(label, key) in CATEGORY_LABELS" :key="key" :value="key">
            {{ label }}
          </option>
        </select>
      </div>

      <div class="field">
        <label for="cal-filter-class">Klasse filtern</label>
        <select id="cal-filter-class" v-model="classFilter">
          <option value="">Alle Klassen</option>
          <option v-for="c in classes" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>

      <div class="field">
        <label for="cal-filter-student">Schüler filtern</label>
        <select id="cal-filter-student" v-model="studentFilter" :disabled="!classFilter">
          <option value="">Alle Schüler der Klasse</option>
          <option v-for="s in filterStudents" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
      </div>

      <button
        v-if="hasActiveFilter"
        type="button"
        class="btn btn-sm filter-reset"
        data-test="cal-reset-filters"
        @click="resetFilters"
      >
        Filter zurücksetzen
      </button>
    </div>

    <LoadingSpinner v-if="loading" label="Lade Kalender …" />

    <div class="calendar-layout">
      <div class="calendar-grid-wrap">
        <div class="weekday-row" aria-hidden="true">
          <span v-for="dayName in WEEKDAY_LABELS" :key="dayName">{{ dayName }}</span>
        </div>
        <div
          ref="gridRef"
          class="calendar-grid"
          role="group"
          :aria-label="`Kalender ${monthTitle}`"
        >
          <button
            v-for="cell in monthCells"
            :key="cell.iso"
            type="button"
            class="day-cell"
            :class="{
              'outside-month': !cell.inCurrentMonth,
              weekend: cell.isWeekend,
              today: cell.iso === todayIso,
              selected: cell.iso === selectedDate,
            }"
            :aria-pressed="cell.iso === selectedDate"
            :aria-label="dayAriaLabel(cell)"
            :data-date="cell.iso"
            @click="selectDay(cell)"
            @keydown="onDayKeydown($event, cell)"
          >
            <span class="day-number">{{ cell.day }}</span>
            <span v-if="entriesByDate.get(cell.iso)?.length" class="day-events" aria-hidden="true">
              <span
                v-for="entry in entriesByDate.get(cell.iso).slice(0, 2)"
                :key="entry.id"
                class="event-chip"
                :class="categoryClass(entry.category)"
                :title="entry.title"
              >
                {{ chipLabel(entry) }}
              </span>
              <span v-if="entriesByDate.get(cell.iso).length > 2" class="event-more">
                +{{ entriesByDate.get(cell.iso).length - 2 }} weitere
              </span>
            </span>
          </button>
        </div>
      </div>

      <CalendarDayPanel
        :selected-date="selectedDate"
        :entries="selectedDayEntries"
        :classes="classes"
        :can-edit="isTeacher"
        :preferred-class-id="classFilter"
        :saving="saving"
        :submit-error="formError"
        :reset-count="resetCount"
        @submit="onCreate"
        @delete="onDelete"
      />
    </div>
  </section>
</template>

<style scoped>
.calendar-panel {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.calendar-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.9rem;
}

.calendar-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.month-title {
  min-width: 9rem;
  text-align: center;
  color: var(--color-heading);
}

.error-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.summary-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
  font-size: 0.85rem;
  font-weight: 500;
}

.summary-pill {
  border: 1px solid transparent;
  transition:
    transform var(--transition-fast),
    box-shadow var(--transition-fast),
    border-color var(--transition-fast);
}

.summary-pill:hover {
  transform: translateY(-1px);
  border-color: currentColor;
}

.summary-pill.active {
  border-color: currentColor;
  box-shadow: inset 0 0 0 1px currentColor;
  font-weight: 700;
}

.calendar-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.85rem;
}

.calendar-filters .field {
  flex: 1 1 200px;
  max-width: 18rem;
}

.filter-reset {
  margin-bottom: 0.1rem;
}

.calendar-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(260px, 1fr);
  gap: 1.25rem;
  align-items: start;
}

.calendar-grid-wrap {
  min-width: 0;
}

.weekday-row {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.35rem;
  margin-bottom: 0.35rem;
  text-align: center;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--color-text-muted);
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.35rem;
}

.day-cell {
  min-height: 4.9rem;
  padding: 0.4rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.28rem;
  text-align: left;
  transition:
    border-color var(--transition-fast),
    background-color var(--transition-fast);
}

.day-cell:hover {
  border-color: var(--color-accent);
  background: var(--color-surface-hover);
}

.day-cell.weekend {
  background: var(--color-surface-muted);
}

.day-cell.outside-month {
  opacity: 0.55;
}

.day-cell.today {
  border-color: var(--color-accent);
  box-shadow: inset 0 0 0 1px var(--color-accent);
}

.day-cell.selected {
  border-color: var(--color-focus);
  box-shadow: inset 0 0 0 2px var(--color-focus);
  background: var(--color-accent-soft);
}

.day-number {
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--color-heading);
}

.day-events {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.event-chip {
  display: block;
  width: 100%;
  padding: 0.08rem 0.3rem;
  border-radius: 4px;
  font-size: 0.7rem;
  font-weight: 600;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.event-more {
  font-size: 0.7rem;
  color: var(--color-text-muted);
  font-weight: 600;
}

.type-sick {
  background: var(--status-sick-bg);
  color: var(--status-sick-fg);
}

.type-absence {
  background: var(--status-excused-bg);
  color: var(--status-excused-fg);
}

.type-appointment {
  background: var(--cal-appointment-bg);
  color: var(--cal-appointment-fg);
}

.type-meeting {
  background: var(--cal-meeting-bg);
  color: var(--cal-meeting-fg);
}

@media (max-width: 960px) {
  .calendar-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .calendar-grid,
  .weekday-row {
    gap: 0.2rem;
  }

  .day-cell {
    min-height: 3.1rem;
    padding: 0.28rem;
    align-items: center;
  }

  .event-chip {
    height: 0.4rem;
    padding: 0;
    color: transparent;
    border-radius: 999px;
  }

  .event-more {
    font-size: 0.65rem;
  }
}
</style>
