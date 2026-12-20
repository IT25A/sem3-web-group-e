<script setup>
import { Calendar } from 'vanilla-calendar-pro'
import 'vanilla-calendar-pro/styles/index.css'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  APPOINTMENT_KINDS,
  createAppointment,
  deleteAppointment,
  getCalendar,
  updateAppointment,
} from '../api/calendar'
import { listClasses, listClassStudents } from '../api/classes'
import { formatApiError } from '../api/client'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { isTeacher, userRole } from '../stores/auth'
import { currentTheme } from '../stores/theme'
import { showToast } from '../stores/toast'
import { formatDateDe, getLocalTodayIso } from '../utils/format'

const todayIso = getLocalTodayIso()
const selectedDate = ref(todayIso)
const view = reactive({
  year: Number(todayIso.slice(0, 4)),
  month: Number(todayIso.slice(5, 7)) - 1,
})

const calendarHost = ref(null)
const events = ref([])
const classes = ref([])
const filterStudents = ref([])
const filter = reactive({ classId: '', studentId: '' })
const loading = ref(false)
const error = ref('')

const isStudentView = computed(() => userRole.value === 'Schueler')

const emptyForm = () => ({
  classId: '',
  kind: APPOINTMENT_KINDS[0],
  studentId: '',
  date: selectedDate.value,
  startTime: '',
  endTime: '',
  title: '',
  note: '',
})
const form = reactive(emptyForm())
const formStudents = ref([])
const editingId = ref(null)
const saving = ref(false)
const formError = ref('')

let calendar = null
let requestSeq = 0

/** Termine und Fehltage gruppiert nach Datum (`YYYY-MM-DD`). */
const eventsByDate = computed(() => {
  const map = new Map()
  for (const event of events.value) {
    map.set(event.date, [...(map.get(event.date) ?? []), event])
  }
  return map
})

/** Einträge des ausgewählten Tages. */
const dayEvents = computed(() => eventsByDate.value.get(selectedDate.value) ?? [])

/** Einträge des angezeigten Monats (zugängliche Alternative zur Kalendergrafik). */
const monthEvents = computed(() => {
  const prefix = `${view.year}-${String(view.month + 1).padStart(2, '0')}`
  return events.value.filter((event) => event.date.startsWith(prefix))
})

const monthLabel = computed(() =>
  new Date(view.year, view.month, 1).toLocaleDateString('de-DE', {
    month: 'long',
    year: 'numeric',
  }),
)

/**
 * Formatiert die Uhrzeit eines Eintrags.
 * @param {{startTime: string, endTime: string}} event Kalendereintrag
 * @returns {string} z. B. `16:00–16:20 Uhr`, `ab 08:00 Uhr` oder `ganztägig`
 */
function timeLabel(event) {
  if (event.startTime && event.endTime) return `${event.startTime}–${event.endTime} Uhr`
  if (event.startTime) return `ab ${event.startTime} Uhr`
  return 'ganztägig'
}

/**
 * Kurzbeschreibung der Einträge eines Tages für Screenreader (`1 Fehltag, 2 Termine`).
 * @param {Array<{type: string}>} list Einträge eines Tages
 * @returns {string} Zusammenfassung
 */
function summarize(list) {
  const absences = list.filter((e) => e.type === 'absence').length
  const appointments = list.length - absences
  const parts = []
  if (absences) parts.push(`${absences} ${absences === 1 ? 'Fehltag' : 'Fehltage'}`)
  if (appointments) parts.push(`${appointments} ${appointments === 1 ? 'Termin' : 'Termine'}`)
  return parts.join(', ')
}

/**
 * Ergänzt einen Kalendertag um farbige Punkte (Fehltag, Elternsprechtag, Klassentermin).
 * Wird von vanilla-calendar-pro für jedes gerenderte Datum aufgerufen.
 * @param {unknown} _self Kalenderinstanz
 * @param {HTMLElement} dateEl Element des Tages (`data-vc-date="YYYY-MM-DD"`)
 */
function decorateDate(_self, dateEl) {
  const iso = dateEl.dataset.vcDate
  const button = dateEl.querySelector('button') ?? dateEl
  button.dataset.defaultLabel ??= button.getAttribute('aria-label') ?? ''
  dateEl.querySelector('.cal-dots')?.remove()
  const list = iso ? eventsByDate.value.get(iso) : undefined
  if (!list?.length) {
    if (button.dataset.defaultLabel) button.setAttribute('aria-label', button.dataset.defaultLabel)
    return
  }
  const dots = document.createElement('span')
  dots.className = 'cal-dots'
  dots.setAttribute('aria-hidden', 'true')
  for (const kind of new Set(list.map((e) => e.kind))) {
    const dot = document.createElement('span')
    dot.className = `cal-dot cal-dot--${kind === 'Fehlzeit' ? 'absence' : kind === 'Elternsprechtag' ? 'meeting' : 'class'}`
    dots.append(dot)
  }
  button.append(dots)
  button.setAttribute('aria-label', `${formatDateDe(iso)}: ${summarize(list)}`)
}

/**
 * Aktualisiert die Punkte aller sichtbaren Tage, ohne den Kalender neu aufzubauen
 * (ein Neuaufbau würde den gerade angezeigten Monat zurücksetzen).
 */
function redecorateDates() {
  calendarHost.value?.querySelectorAll('[data-vc-date]').forEach((el) => decorateDate(null, el))
}

/**
 * Lädt die Einträge des angezeigten Monats samt Randtagen (GET /calendar).
 * Veraltete Antworten werden verworfen.
 */
async function loadEvents() {
  const seq = ++requestSeq
  loading.value = true
  error.value = ''
  const from = new Date(view.year, view.month, 1)
  from.setDate(from.getDate() - 7)
  const to = new Date(view.year, view.month + 1, 0)
  to.setDate(to.getDate() + 7)
  try {
    const res = await getCalendar({
      classId: filter.classId,
      studentId: filter.studentId,
      from: getLocalTodayIso(from),
      to: getLocalTodayIso(to),
    })
    if (seq !== requestSeq) return
    events.value = res.events
    redecorateDates()
  } catch (err) {
    if (seq !== requestSeq) return
    events.value = []
    redecorateDates()
    error.value = formatApiError(err, 'Kalender konnte nicht geladen werden.')
  } finally {
    if (seq === requestSeq) loading.value = false
  }
}

/**
 * Übernimmt Monat/Jahr aus der Kalenderinstanz und lädt bei einem Wechsel neu.
 * @param {Calendar} self Kalenderinstanz von vanilla-calendar-pro
 */
function syncView(self) {
  const { selectedMonth, selectedYear } = self.context
  if (selectedMonth === view.month && selectedYear === view.year) return
  view.month = selectedMonth
  view.year = selectedYear
  loadEvents()
}

/**
 * Wählt den angeklickten Tag aus.
 * @param {Calendar} self Kalenderinstanz
 */
function onClickDate(self) {
  const [iso] = self.context.selectedDates
  if (iso) selectedDate.value = iso
}

/** Lädt die Klassen für Filter und Terminformular (nicht für Schüler). */
async function loadClasses() {
  try {
    classes.value = await listClasses()
  } catch (err) {
    error.value = formatApiError(err, 'Klassen konnten nicht geladen werden.')
  }
}

/**
 * Lädt die Schüler einer Klasse für ein Auswahlfeld.
 * @param {string | number} classId Klassen-ID (leer = keine Auswahl)
 * @returns {Promise<Array<{id: number, name: string}>>} Schüler der Klasse
 */
async function studentsOf(classId) {
  if (!classId) return []
  try {
    return (await listClassStudents(classId, { limit: 100 })).items
  } catch (err) {
    formError.value = formatApiError(err, 'Schüler konnten nicht geladen werden.')
    return []
  }
}

/** Setzt das Terminformular zurück und verlässt den Bearbeiten-Modus. */
function resetForm() {
  Object.assign(form, emptyForm(), { classId: filter.classId || classes.value[0]?.id || '' })
  editingId.value = null
  formError.value = ''
}

/**
 * Lädt einen bestehenden Termin zum Bearbeiten ins Formular.
 * @param {import('../api/calendar').CalendarEvent} event Termin aus dem Kalender
 */
function startEdit(event) {
  const cls = classes.value.find((c) => c.name === event.className)
  Object.assign(form, {
    classId: cls?.id ?? '',
    kind: event.kind,
    studentId: event.studentId ?? '',
    date: event.date,
    startTime: event.startTime,
    endTime: event.endTime,
    title: event.title,
    note: event.note,
  })
  editingId.value = event.appointmentId
  formError.value = ''
  document.getElementById('appointment-form')?.scrollIntoView?.({ block: 'center' })
}

/**
 * Prüft das Terminformular.
 * @returns {string} Fehlermeldung oder leerer String
 */
function validateForm() {
  if (!form.classId) return 'Bitte eine Klasse auswählen.'
  if (form.kind === 'Elternsprechtag' && !form.studentId) return 'Bitte einen Schüler auswählen.'
  if (form.title.trim().length < 2) return 'Titel muss mindestens 2 Zeichen lang sein.'
  if (!form.date) return 'Bitte ein Datum angeben.'
  if (form.endTime && !form.startTime) return 'Ein Ende braucht auch einen Beginn.'
  if (form.startTime && form.endTime && form.endTime < form.startTime) {
    return 'Das Ende darf nicht vor dem Beginn liegen.'
  }
  return ''
}

/** Legt einen Termin an (POST) oder speichert Änderungen (PUT). */
async function onSubmit() {
  formError.value = validateForm()
  if (formError.value) return
  saving.value = true
  const payload = {
    classId: Number(form.classId),
    kind: form.kind,
    studentId: form.kind === 'Elternsprechtag' ? Number(form.studentId) : null,
    date: form.date,
    startTime: form.startTime,
    endTime: form.endTime,
    title: form.title.trim(),
    note: form.note.trim(),
  }
  try {
    if (editingId.value) {
      await updateAppointment(editingId.value, payload)
      showToast('Termin wurde aktualisiert.')
    } else {
      await createAppointment(payload)
      showToast('Termin wurde angelegt.')
    }
    selectedDate.value = payload.date
    resetForm()
    await loadEvents()
  } catch (err) {
    formError.value = formatApiError(err, 'Termin konnte nicht gespeichert werden.')
  } finally {
    saving.value = false
  }
}

/**
 * Löscht einen Termin nach Rückfrage (DELETE /appointments/:id).
 * @param {import('../api/calendar').CalendarEvent} event Termin aus dem Kalender
 */
async function onDelete(event) {
  if (!confirm(`„${event.title}“ wirklich löschen?`)) return
  try {
    await deleteAppointment(event.appointmentId)
    showToast('Termin wurde gelöscht.')
    if (editingId.value === event.appointmentId) resetForm()
    await loadEvents()
  } catch (err) {
    showToast(formatApiError(err, 'Termin konnte nicht gelöscht werden.'), 'error')
  }
}

watch(
  () => filter.classId,
  async (classId) => {
    filter.studentId = ''
    filterStudents.value = await studentsOf(classId)
    if (!editingId.value) form.classId = classId || form.classId
    await loadEvents()
  },
)
watch(() => filter.studentId, loadEvents)
let formStudentsSeq = 0

watch(
  () => form.classId,
  async (classId) => {
    const seq = ++formStudentsSeq
    const list = await studentsOf(classId)
    if (seq !== formStudentsSeq) return
    formStudents.value = list
    // Ein beim Bearbeiten gesetzter Schüler bleibt erhalten, solange er zur Klasse gehört.
    if (!list.some((s) => s.id === form.studentId)) form.studentId = ''
  },
)
watch(selectedDate, (date) => {
  if (!editingId.value) form.date = date
})
watch(currentTheme, (theme) => calendar?.set({ selectedTheme: theme }))

onMounted(async () => {
  calendar = new Calendar(calendarHost.value, {
    locale: 'de-DE',
    firstWeekday: 1,
    selectionDatesMode: 'single',
    enableDateToggle: false,
    selectedTheme: currentTheme.value,
    selectedDates: [selectedDate.value],
    selectedMonth: view.month,
    selectedYear: view.year,
    onClickDate,
    onClickArrow: syncView,
    onClickMonth: syncView,
    onClickYear: syncView,
    onCreateDateEls: decorateDate,
  })
  calendar.init()
  if (!isStudentView.value) {
    await loadClasses()
    resetForm()
  }
  await loadEvents()
})

onBeforeUnmount(() => calendar?.destroy())
</script>

<template>
  <main id="main-content">
    <div class="page-header">
      <div>
        <h1>Kalender</h1>
        <p class="page-subtitle" data-test="calendar-subtitle">
          <template v-if="isStudentView"
            >Deine Fehltage und Termine sowie die Termine deiner Klasse.</template
          >
          <template v-else>Fehltage der Schüler, Elternsprechtage und Klassentermine.</template>
        </p>
      </div>
    </div>

    <form v-if="!isStudentView" class="card filters" aria-label="Kalender filtern" @submit.prevent>
      <div class="field">
        <label for="cal-class">Klasse</label>
        <select id="cal-class" v-model="filter.classId">
          <option value="">Alle Klassen</option>
          <option v-for="c in classes" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
      <div class="field">
        <label for="cal-student">Schüler</label>
        <select id="cal-student" v-model="filter.studentId" :disabled="!filter.classId">
          <option value="">Alle Schüler der Klasse</option>
          <option v-for="s in filterStudents" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
      </div>
    </form>

    <p v-if="error" class="alert alert-error error-row" role="alert">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-sm" @click="loadEvents">Erneut laden</button>
    </p>

    <div class="cal-layout">
      <section class="card cal-card" aria-labelledby="cal-heading">
        <h2 id="cal-heading" class="sr-only">Monatskalender {{ monthLabel }}</h2>
        <div ref="calendarHost" class="cal-host" data-test="calendar-host"></div>
        <ul class="legend" aria-label="Legende">
          <li><span class="cal-dot cal-dot--absence" aria-hidden="true"></span> Fehltag</li>
          <li><span class="cal-dot cal-dot--meeting" aria-hidden="true"></span> Elternsprechtag</li>
          <li><span class="cal-dot cal-dot--class" aria-hidden="true"></span> Klassentermin</li>
        </ul>
        <LoadingSpinner v-if="loading" label="Lade Kalender …" />
      </section>

      <section class="card" aria-labelledby="day-heading" aria-live="polite">
        <h2 id="day-heading">{{ formatDateDe(selectedDate) }}</h2>
        <p v-if="!dayEvents.length" class="empty-state" data-test="day-empty">
          Keine Einträge an diesem Tag.
        </p>
        <ul v-else class="event-list">
          <li v-for="event in dayEvents" :key="event.id" class="event" data-test="day-event">
            <div class="event-head">
              <StatusBadge v-if="event.status" :status="event.status" />
              <span v-else class="pill">{{ event.kind }}</span>
              <span class="event-time">{{ timeLabel(event) }}</span>
            </div>
            <strong>{{ event.title }}</strong>
            <span class="event-meta">
              Klasse {{ event.className
              }}<template v-if="event.studentName && event.type === 'appointment'">
                · {{ event.studentName }}</template
              >
            </span>
            <span v-if="event.note" class="event-note">{{ event.note }}</span>
            <div v-if="isTeacher && event.appointmentId" class="event-actions">
              <button type="button" class="btn btn-sm" @click="startEdit(event)">Bearbeiten</button>
              <button type="button" class="btn btn-sm btn-danger" @click="onDelete(event)">
                Löschen
              </button>
            </div>
          </li>
        </ul>
      </section>
    </div>

    <form
      v-if="isTeacher"
      id="appointment-form"
      class="card appointment-form"
      novalidate
      aria-labelledby="form-heading"
      @submit.prevent="onSubmit"
    >
      <h2 id="form-heading">{{ editingId ? 'Termin bearbeiten' : 'Neuer Termin' }}</h2>
      <p v-if="formError" class="alert alert-error" role="alert">{{ formError }}</p>

      <div class="field-row">
        <div class="field">
          <label for="ap-class">Klasse *</label>
          <select id="ap-class" v-model="form.classId" :disabled="Boolean(editingId)" required>
            <option v-for="c in classes" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </div>
        <div class="field">
          <label for="ap-kind">Art *</label>
          <select id="ap-kind" v-model="form.kind" required>
            <option v-for="kind in APPOINTMENT_KINDS" :key="kind" :value="kind">{{ kind }}</option>
          </select>
        </div>
        <div v-if="form.kind === 'Elternsprechtag'" class="field">
          <label for="ap-student">Schüler *</label>
          <select id="ap-student" v-model="form.studentId" required>
            <option value="" disabled>Bitte wählen</option>
            <option v-for="s in formStudents" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label for="ap-date">Datum *</label>
          <input id="ap-date" v-model="form.date" type="date" required />
        </div>
        <div class="field">
          <label for="ap-start">Beginn</label>
          <input id="ap-start" v-model="form.startTime" type="time" />
        </div>
        <div class="field">
          <label for="ap-end">Ende</label>
          <input id="ap-end" v-model="form.endTime" type="time" />
        </div>
      </div>

      <div class="field">
        <label for="ap-title">Titel *</label>
        <input id="ap-title" v-model="form.title" type="text" minlength="2" required />
      </div>
      <div class="field">
        <label for="ap-note">Notiz</label>
        <textarea id="ap-note" v-model="form.note" rows="2"></textarea>
      </div>

      <div class="actions">
        <button type="submit" class="btn btn-primary" :disabled="saving">
          {{ editingId ? 'Speichern' : 'Termin anlegen' }}
        </button>
        <button v-if="editingId" type="button" class="btn" @click="resetForm">Abbrechen</button>
      </div>
    </form>

    <section class="card" aria-labelledby="month-heading">
      <h2 id="month-heading">Alle Einträge im {{ monthLabel }}</h2>
      <p v-if="!monthEvents.length" class="empty-state" data-test="month-empty">
        Keine Einträge in diesem Monat.
      </p>
      <div v-else class="table-wrapper">
        <table>
          <caption class="sr-only">
            Fehltage und Termine im
            {{
              monthLabel
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">Datum</th>
              <th scope="col">Zeit</th>
              <th scope="col">Eintrag</th>
              <th scope="col">Klasse</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="event in monthEvents" :key="event.id" data-test="month-event">
              <td>{{ formatDateDe(event.date) }}</td>
              <td>{{ timeLabel(event) }}</td>
              <td>
                <StatusBadge v-if="event.status" :status="event.status" />
                <span v-else class="pill">{{ event.kind }}</span>
                {{ event.title }}
              </td>
              <td>{{ event.className }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>
</template>

<style scoped>
main {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 0.9rem;
}

.error-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.cal-layout {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.25rem;
  align-items: start;
}

.cal-card {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.cal-host {
  display: flex;
  justify-content: center;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1.1rem;
  list-style: none;
  padding: 0;
  margin: 0;
  color: var(--color-text-muted);
  font-size: 0.88rem;
}

.legend li {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.event-list {
  list-style: none;
  padding: 0;
  margin: 0.75rem 0 0;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.event {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.75rem 0.9rem;
  border-radius: var(--radius-sm);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
}

.event-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.event-time,
.event-meta,
.event-note {
  color: var(--color-text-muted);
  font-size: 0.88rem;
}

.event-actions {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.35rem;
}

.appointment-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.field-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.9rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
</style>

<!-- Nicht scoped: Die Punkte werden von vanilla-calendar-pro dynamisch ins DOM geschrieben. -->
<style>
.cal-dots {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 1px;
  display: flex;
  justify-content: center;
  gap: 2px;
  pointer-events: none;
}

.cal-dot {
  display: inline-block;
  width: 0.42rem;
  height: 0.42rem;
  border-radius: 50%;
}

.cal-dot--absence {
  background: #d32f2f;
}

.cal-dot--meeting {
  background: #1565c0;
}

.cal-dot--class {
  background: #ef8f00;
}

[data-theme='dark'] .cal-dot--meeting {
  background: #64b5f6;
}

[data-theme='dark'] .cal-dot--absence {
  background: #ff8a80;
}

.cal-host .vc {
  width: 100%;
  max-width: 24rem;
  border-radius: var(--radius-md);
}

.cal-host .vc-date__btn {
  position: relative;
}
</style>
