<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { formatApiError } from '../api/client'
import {
  addStudentEntry,
  CALENDAR_ENTRY_TYPES,
  listStudentCalendarData,
  STUDENT_CLASSES,
} from '../api/students'
import CalendarDayPanel from './CalendarDayPanel.vue'
import LoadingSpinner from './LoadingSpinner.vue'
import { showToast } from '../stores/toast'
import {
  ABSENCE_GROUP_FILTER,
  buildMonthGrid,
  formatMonthTitle,
  getCalendarTypeClass,
  isAbsenceType,
  matchesCalendarTypeFilter,
  mergeTodayAbsences,
  shiftIsoDate,
  shiftMonth,
  WEEKDAY_LABELS,
} from '../utils/calendar'
import { formatDateDe, getLocalTodayIso } from '../utils/format'

const todayIso = getLocalTodayIso()
const [initYear, initMonth] = todayIso.split('-').map(Number)

const students = ref([])
const rawEntries = ref([])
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

/** Alphabetisch sortierte Schülerliste für Dropdowns. */
const sortedStudents = computed(() =>
  [...students.value].sort((a, b) => a.name.localeCompare(b.name, 'de')),
)

/** Vorhandene Klassen in logischer Reihenfolge (7a..10c, danach alphabetisch). */
const availableClasses = computed(() => {
  const present = new Set(students.value.map((s) => s.class).filter(Boolean))
  const ordered = STUDENT_CLASSES.filter((cls) => present.has(cls))
  const extras = [...present].filter((cls) => !STUDENT_CLASSES.includes(cls)).sort()
  return [...ordered, ...extras]
})

/** Schülerauswahl passend zur aktuell gewählten Klasse. */
const studentsInSelectedClass = computed(() =>
  sortedStudents.value.filter((s) => !classFilter.value || s.class === classFilter.value),
)

watch(classFilter, (nextClass) => {
  if (!nextClass || !studentFilter.value) return
  const selected = students.value.find((s) => String(s.id) === studentFilter.value)
  if (selected && selected.class !== nextClass) {
    studentFilter.value = ''
  }
})

/** Alle Kalendereinträge inkl. heutiger Tagesstatus-Fehlzeiten ohne Duplikate. */
const allEntries = computed(() => mergeTodayAbsences(students.value, rawEntries.value, todayIso))

/** Nach Klasse und Schüler gefilterte Einträge (unabhängig vom Typfilter für stabile Zähler). */
const scopeFilteredEntries = computed(() =>
  allEntries.value.filter(
    (entry) =>
      (!classFilter.value || entry.studentClass === classFilter.value) &&
      (!studentFilter.value || entry.studentId === Number(studentFilter.value)),
  ),
)

/** Gefilterte Einträge nach Klasse, Schüler und Typ (inkl. Fehlzeit-Gruppenfilter). */
const filteredEntries = computed(() =>
  scopeFilteredEntries.value.filter((entry) =>
    matchesCalendarTypeFilter(entry.type, typeFilter.value),
  ),
)

const hasActiveFilter = computed(() =>
  Boolean(typeFilter.value || classFilter.value || studentFilter.value),
)

/** Gruppiert alle gefilterten Einträge nach ISO-Datum (`YYYY-MM-DD`). */
const entriesByDate = computed(() => {
  const map = new Map()
  for (const entry of filteredEntries.value) {
    const list = map.get(entry.date)
    if (list) {
      list.push(entry)
    } else {
      map.set(entry.date, [entry])
    }
  }
  return map
})

const monthTitle = computed(() => formatMonthTitle(viewYear.value, viewMonth.value))
const monthCells = computed(() => buildMonthGrid(viewYear.value, viewMonth.value))
const activeMonthPrefix = computed(
  () => `${viewYear.value}-${String(viewMonth.value + 1).padStart(2, '0')}`,
)

/** Kennzahlen für den aktuell angezeigten Monat (unbeeinflusst vom Typfilter). */
const monthSummary = computed(() => {
  let absences = 0
  let excused = 0
  let sickDays = 0
  let appointments = 0
  let meetings = 0

  for (const entry of scopeFilteredEntries.value) {
    if (!entry.date.startsWith(activeMonthPrefix.value)) continue
    if (isAbsenceType(entry.type)) absences++
    if (entry.type === 'Fehlzeit') excused++
    if (entry.type === 'Krankheitstag') sickDays++
    if (entry.type === 'Termin') appointments++
    if (entry.type === 'Gespräch') meetings++
  }
  return { absences, excused, sickDays, appointments, meetings }
})

/** Einträge für den aktuell ausgewählten Kalendertag. */
const selectedDayEntries = computed(() => entriesByDate.value.get(selectedDate.value) ?? [])

/**
 * Erzeugt ein kompaktes Chip-Label mit Typ und Vornamen für Desktop-Tageszellen.
 * @param {import('../api/students').CalendarEntry} entry Kalendereintrag
 * @returns {string} Kompakte Anzeige
 */
function chipLabel(entry) {
  const firstName = entry.studentName?.trim().split(/\s+/)[0] ?? ''
  return firstName ? `${entry.type} · ${firstName}` : entry.type
}

/**
 * Baut einen barrierefreien Namen für eine Tageszelle.
 * @param {{iso: string}} cell Tageszelle
 * @returns {string} Lesbarer Screenreader-Text
 */
function dayAriaLabel(cell) {
  const count = entriesByDate.value.get(cell.iso)?.length ?? 0
  const dateLabel = formatDateDe(cell.iso)
  if (count === 0) return `${dateLabel}, keine Einträge`
  if (count === 1) return `${dateLabel}, 1 Eintrag`
  return `${dateLabel}, ${count} Einträge`
}

/**
 * Schaltet den Typfilter über die interaktiven Monats-Pills um.
 * @param {string} nextType Gewünschter Filterwert (`ABSENCE_GROUP_FILTER` oder Eintragstyp)
 */
function toggleTypeFilter(nextType) {
  typeFilter.value = typeFilter.value === nextType ? '' : nextType
}

/** Setzt Typ-, Klassen- und Schülerfilter zurück. */
function resetFilters() {
  typeFilter.value = ''
  classFilter.value = ''
  studentFilter.value = ''
}

/**
 * Springt im Monatsraster um die angegebene Anzahl Monate.
 * @param {number} delta -1 für vorherigen, +1 für nächsten Monat
 */
function changeMonth(delta) {
  const next = shiftMonth(viewYear.value, viewMonth.value, delta)
  viewYear.value = next.year
  viewMonth.value = next.monthIndex
}

/**
 * Setzt die angezeigte Monatsansicht passend zu einem ISO-Datum.
 * @param {string} isoDate ISO-Datum (`YYYY-MM-DD`)
 */
function syncMonthToDate(isoDate) {
  const parts = isoDate.split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return
  viewYear.value = parts[0]
  viewMonth.value = parts[1] - 1
}

/** Springt auf den heutigen Tag. */
function goToToday() {
  selectedDate.value = todayIso
  syncMonthToDate(todayIso)
}

/**
 * Wählt einen Kalendertag aus.
 * @param {{iso: string, inCurrentMonth: boolean}} cell Ausgewählte Tageszelle
 */
function selectDay(cell) {
  selectedDate.value = cell.iso
  if (!cell.inCurrentMonth) {
    syncMonthToDate(cell.iso)
  }
}

/**
 * Ermöglicht vollständige Tastaturnavigation im Kalender (Pfeiltasten & Bild-Auf/-Ab).
 * @param {KeyboardEvent} event Tastaturereignis
 * @param {{iso: string}} cell Aktuell fokussierte Tageszelle
 */
async function onDayKeydown(event, cell) {
  let targetIso
  if (event.key === 'ArrowLeft') targetIso = shiftIsoDate(cell.iso, -1)
  else if (event.key === 'ArrowRight') targetIso = shiftIsoDate(cell.iso, 1)
  else if (event.key === 'ArrowUp') targetIso = shiftIsoDate(cell.iso, -7)
  else if (event.key === 'ArrowDown') targetIso = shiftIsoDate(cell.iso, 7)
  else if (event.key === 'PageUp' || event.key === 'PageDown') {
    const delta = event.key === 'PageUp' ? -1 : 1
    const [y, m, d] = cell.iso.split('-').map(Number)
    const next = shiftMonth(y, m - 1, delta)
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

/** Lädt Schüler und Einträge über die bestehenden REST-Endpoints (mit Race-Condition-Schutz). */
async function load() {
  const seq = ++requestSeq
  loading.value = true
  error.value = ''
  try {
    const data = await listStudentCalendarData()
    if (seq !== requestSeq) return
    students.value = data.students
    rawEntries.value = data.entries
  } catch (err) {
    if (seq !== requestSeq) return
    error.value = formatApiError(err, 'Kalenderdaten konnten nicht geladen werden.')
  } finally {
    if (seq === requestSeq) {
      loading.value = false
    }
  }
}

/**
 * Speichert einen neuen Kalendereintrag über `POST /students/:id/entries` und sorgt dafür,
 * dass er trotz aktiver Filter sofort sichtbar ist.
 * @param {{studentId: number, type: string, date: string, note: string}} payload Formulardaten
 */
async function onCreateEntry({ studentId, type, date, note }) {
  formError.value = ''
  const student = students.value.find((s) => s.id === studentId)
  if (!student) {
    formError.value = 'Ausgewählter Schüler wurde nicht gefunden.'
    return
  }

  saving.value = true
  try {
    const created = await addStudentEntry(studentId, { type, date, note })
    rawEntries.value.push({
      ...created,
      studentId: student.id,
      studentName: student.name,
      studentClass: student.class,
    })
    if (typeFilter.value && !matchesCalendarTypeFilter(created.type, typeFilter.value)) {
      typeFilter.value = ''
    }
    if (classFilter.value && classFilter.value !== student.class) {
      classFilter.value = ''
    }
    if (studentFilter.value && Number(studentFilter.value) !== student.id) {
      studentFilter.value = ''
    }
    selectedDate.value = created.date
    syncMonthToDate(created.date)
    resetCount.value++
    showToast('Kalendereintrag gespeichert.')
  } catch (err) {
    formError.value = formatApiError(err, 'Kalendereintrag konnte nicht gespeichert werden.')
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="card calendar-panel" aria-labelledby="calendar-heading">
    <div class="calendar-head">
      <div>
        <h2 id="calendar-heading">Fehlzeiten- &amp; Terminkalender</h2>
        <p class="page-subtitle">
          Übersicht über Fehltage, Krankheitstage, Termine und Gespräche. Neue Einträge werden über
          <code>POST /api/students/:id/entries</code> gespeichert.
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

    <LoadingSpinner v-if="loading" label="Lade Kalendereinträge …" />
    <div v-else-if="error" class="alert alert-error error-row" role="alert">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-sm" @click="load">Erneut laden</button>
    </div>

    <template v-else>
      <div class="summary-row" role="group" aria-label="Monatsübersicht und Schnellfilter">
        <button
          type="button"
          class="summary-pill pill"
          :class="{ active: typeFilter === ABSENCE_GROUP_FILTER }"
          :aria-pressed="typeFilter === ABSENCE_GROUP_FILTER"
          data-test="sum-absences"
          @click="toggleTypeFilter(ABSENCE_GROUP_FILTER)"
        >
          Fehltage gesamt: <strong>{{ monthSummary.absences }}</strong>
        </button>
        <button
          type="button"
          class="summary-pill summary-chip type-absence"
          :class="{ active: typeFilter === 'Fehlzeit' }"
          :aria-pressed="typeFilter === 'Fehlzeit'"
          data-test="sum-excused"
          @click="toggleTypeFilter('Fehlzeit')"
        >
          Fehlzeiten: <strong>{{ monthSummary.excused }}</strong>
        </button>
        <button
          type="button"
          class="summary-pill summary-chip type-sick"
          :class="{ active: typeFilter === 'Krankheitstag' }"
          :aria-pressed="typeFilter === 'Krankheitstag'"
          data-test="sum-sick"
          @click="toggleTypeFilter('Krankheitstag')"
        >
          Krankheitstage: <strong>{{ monthSummary.sickDays }}</strong>
        </button>
        <button
          type="button"
          class="summary-pill summary-chip type-appointment"
          :class="{ active: typeFilter === 'Termin' }"
          :aria-pressed="typeFilter === 'Termin'"
          data-test="sum-appointments"
          @click="toggleTypeFilter('Termin')"
        >
          Termine: <strong>{{ monthSummary.appointments }}</strong>
        </button>
        <button
          type="button"
          class="summary-pill summary-chip type-meeting"
          :class="{ active: typeFilter === 'Gespräch' }"
          :aria-pressed="typeFilter === 'Gespräch'"
          data-test="sum-meetings"
          @click="toggleTypeFilter('Gespräch')"
        >
          Gespräche: <strong>{{ monthSummary.meetings }}</strong>
        </button>
      </div>

      <div class="calendar-filters">
        <div class="field">
          <label for="cal-filter-type">Eintragstyp filtern</label>
          <select id="cal-filter-type" v-model="typeFilter">
            <option value="">Alle Typen</option>
            <option :value="ABSENCE_GROUP_FILTER">Alle Fehltage (Fehlzeit + Krankheitstag)</option>
            <option v-for="t in CALENDAR_ENTRY_TYPES" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>

        <div class="field">
          <label for="cal-filter-class">Klasse filtern</label>
          <select id="cal-filter-class" v-model="classFilter">
            <option value="">Alle Klassen</option>
            <option v-for="cls in availableClasses" :key="cls" :value="cls">{{ cls }}</option>
          </select>
        </div>

        <div class="field">
          <label for="cal-filter-student">Schüler filtern</label>
          <select id="cal-filter-student" v-model="studentFilter">
            <option value="">Alle Schüler</option>
            <option v-for="s in studentsInSelectedClass" :key="s.id" :value="String(s.id)">
              {{ s.name }} ({{ s.class }})
            </option>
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
              <span
                v-if="entriesByDate.get(cell.iso)?.length"
                class="day-events"
                aria-hidden="true"
              >
                <span
                  v-for="entry in entriesByDate.get(cell.iso).slice(0, 2)"
                  :key="entry.id"
                  class="event-chip"
                  :class="getCalendarTypeClass(entry.type)"
                  :title="`${entry.type}: ${entry.studentName} – ${entry.note}`"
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
          :students="sortedStudents"
          :saving="saving"
          :submit-error="formError"
          :reset-count="resetCount"
          :preferred-student-id="studentFilter"
          @submit="onCreateEntry"
        />
      </div>
    </template>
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
