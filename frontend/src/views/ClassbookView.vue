<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { listClasses } from '../api/classes'
import { formatApiError } from '../api/client'
import {
  createLesson,
  deleteLesson,
  getLesson,
  listLessons,
  setAttendance,
  updateLesson,
} from '../api/lessons'
import { STUDENT_STATUSES } from '../api/students'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { showToast } from '../stores/toast'
import { formatDateDe, getLocalTodayIso } from '../utils/format'

const classes = ref([])
const filter = reactive({ classId: '', date: '' })
const lessons = ref([])
const loading = ref(false)
const error = ref('')

/** Leeres Eingabeformular für einen Klassenbuch-Eintrag (Datum = heute, 1. Stunde). */
const emptyForm = () => ({
  subject: '',
  date: getLocalTodayIso(),
  period: 1,
  topic: '',
  homework: '',
})
const form = reactive(emptyForm())
const editingId = ref(null)
const saving = ref(false)
const formError = ref('')

const openLesson = ref(null)
const attendanceLoading = ref(false)
const attendanceError = ref('')
const savingStudentId = ref(null)

let lessonsSeq = 0
let attendanceSeq = 0

const className = computed(
  () => classes.value.find((c) => c.id === Number(filter.classId))?.name ?? '',
)

/** Lädt die Unterrichtsstunden der gewählten Klasse (GET /lessons?classId=&date=). */
async function loadLessons() {
  const seq = ++lessonsSeq
  if (!filter.classId) return
  loading.value = true
  error.value = ''
  try {
    const res = await listLessons({ classId: filter.classId, date: filter.date })
    if (seq === lessonsSeq) lessons.value = res
  } catch (err) {
    if (seq === lessonsSeq) {
      lessons.value = []
      error.value = formatApiError(err, 'Klassenbuch konnte nicht geladen werden.')
    }
  } finally {
    if (seq === lessonsSeq) loading.value = false
  }
}

/** Setzt das Formular zurück und verlässt den Bearbeiten-Modus. */
function resetForm() {
  Object.assign(form, emptyForm(), filter.date ? { date: filter.date } : {})
  editingId.value = null
  formError.value = ''
}

/**
 * Lädt eine Stunde zum Bearbeiten ins Formular.
 * @param {import('../api/lessons').Lesson} lesson Stunde aus der Liste
 */
function startEdit(lesson) {
  Object.assign(form, {
    subject: lesson.subject,
    date: lesson.date,
    period: lesson.period,
    topic: lesson.topic,
    homework: lesson.homework,
  })
  editingId.value = lesson.id
  formError.value = ''
  document.getElementById('lesson-form')?.scrollIntoView?.({ block: 'center' })
}

/**
 * Prüft das Formular.
 * @returns {string} Fehlermeldung oder leerer String
 */
function validate() {
  if (form.subject.trim().length < 2) return 'Fach muss mindestens 2 Zeichen lang sein.'
  if (!form.date) return 'Bitte ein Datum angeben.'
  const period = Number(form.period)
  if (!Number.isInteger(period) || period < 1 || period > 10) {
    return 'Stunde muss eine Zahl zwischen 1 und 10 sein.'
  }
  if (!form.topic.trim()) return 'Bitte ein Thema angeben.'
  return ''
}

/** Erstellt einen Klassenbuch-Eintrag (POST) oder speichert Änderungen (PUT). */
async function onSubmit() {
  formError.value = validate()
  if (formError.value) return
  saving.value = true
  const payload = {
    subject: form.subject.trim(),
    date: form.date,
    period: Number(form.period),
    topic: form.topic.trim(),
    homework: form.homework.trim(),
  }
  try {
    if (editingId.value) {
      await updateLesson(editingId.value, payload)
      if (openLesson.value?.id === editingId.value) {
        Object.assign(openLesson.value, payload)
      }
      showToast('Eintrag wurde aktualisiert.')
    } else {
      await createLesson({ ...payload, classId: Number(filter.classId) })
      showToast('Eintrag wurde angelegt.')
    }
    resetForm()
    await loadLessons()
  } catch (err) {
    formError.value = formatApiError(err, 'Eintrag konnte nicht gespeichert werden.')
  } finally {
    saving.value = false
  }
}

/**
 * Löscht einen Klassenbuch-Eintrag nach Rückfrage (DELETE /lessons/:id) und lädt die Liste neu.
 * @param {import('../api/lessons').Lesson} lesson Stunde aus der Liste
 */
async function onDelete(lesson) {
  if (!confirm(`Eintrag „${lesson.subject}: ${lesson.topic}“ wirklich löschen?`)) return
  try {
    await deleteLesson(lesson.id)
    if (openLesson.value?.id === lesson.id) {
      attendanceSeq++
      openLesson.value = null
    }
    if (editingId.value === lesson.id) resetForm()
    showToast('Eintrag wurde gelöscht.')
    await loadLessons()
  } catch (err) {
    showToast(formatApiError(err, 'Eintrag konnte nicht gelöscht werden.'), 'error')
  }
}

/**
 * Öffnet die Anwesenheitsliste einer Stunde (GET /lessons/:id); ein zweiter Klick schließt sie.
 * @param {import('../api/lessons').Lesson} lesson Stunde aus der Liste
 */
async function toggleAttendance(lesson) {
  if (openLesson.value?.id === lesson.id) {
    attendanceSeq++
    openLesson.value = null
    return
  }
  const seq = ++attendanceSeq
  attendanceLoading.value = true
  attendanceError.value = ''
  openLesson.value = { ...lesson, attendance: [] }
  try {
    const loaded = await getLesson(lesson.id)
    if (seq === attendanceSeq) openLesson.value = loaded
  } catch (err) {
    if (seq === attendanceSeq) {
      attendanceError.value = formatApiError(err, 'Anwesenheit konnte nicht geladen werden.')
    }
  } finally {
    if (seq === attendanceSeq) attendanceLoading.value = false
  }
}

/**
 * Speichert Status und Notiz eines Schülers (PUT /lessons/:id/attendance).
 * @param {{studentId: number, studentName: string, status: string | null, note: string}} row Zeile der Anwesenheitsliste
 */
async function saveAttendance(row) {
  if (!row.status) {
    showToast('Bitte zuerst einen Status wählen.', 'error')
    return
  }
  savingStudentId.value = row.studentId
  try {
    await setAttendance(openLesson.value.id, {
      studentId: row.studentId,
      status: row.status,
      note: row.note,
    })
    showToast(`${row.studentName}: ${row.status}`)
  } catch (err) {
    showToast(formatApiError(err, 'Anwesenheit konnte nicht gespeichert werden.'), 'error')
  } finally {
    savingStudentId.value = null
  }
}

/** Lädt die Klassenliste und wählt standardmäßig Klasse 10a oder die erste Klasse aus. */
async function loadClasses() {
  error.value = ''
  try {
    classes.value = await listClasses()
    filter.classId = classes.value.find((c) => c.name === '10a')?.id ?? classes.value[0]?.id ?? ''
  } catch (err) {
    error.value = formatApiError(err, 'Klassen konnten nicht geladen werden.')
  }
}

/** Lädt bei fehlender Klassenauswahl die Klassen neu, sonst die Unterrichtsstunden. */
async function reload() {
  if (!filter.classId) {
    await loadClasses()
  } else {
    await loadLessons()
  }
}

watch(
  () => [filter.classId, filter.date],
  () => {
    attendanceSeq++
    openLesson.value = null
    if (!editingId.value) resetForm()
    loadLessons()
  },
)

onMounted(loadClasses)
</script>

<template>
  <main id="main-content">
    <div class="page-header">
      <div>
        <h1>Klassenbuch</h1>
        <p class="page-subtitle">
          Unterrichtsstunden mit Thema und Hausaufgabe sowie Anwesenheit pro Stunde.
        </p>
      </div>
    </div>

    <form class="card filters" aria-label="Klassenbuch filtern" @submit.prevent>
      <div class="field">
        <label for="cb-class">Klasse</label>
        <select id="cb-class" v-model="filter.classId">
          <option v-for="c in classes" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
      <div class="field">
        <label for="cb-date">Datum (leer = alle Tage)</label>
        <input id="cb-date" v-model="filter.date" type="date" />
      </div>
      <div class="field filter-reset">
        <button type="button" class="btn" :disabled="!filter.date" @click="filter.date = ''">
          Datum zurücksetzen
        </button>
      </div>
    </form>

    <LoadingSpinner v-if="loading" label="Lade Klassenbuch …" />
    <div v-else-if="error" class="alert alert-error error-row" role="alert">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-sm" @click="reload">Erneut laden</button>
    </div>
    <p v-else-if="!lessons.length" class="empty-state" data-test="no-lessons">
      Keine Einträge für Klasse {{ className
      }}{{ filter.date ? ` am ${formatDateDe(filter.date)}` : '' }}.
    </p>

    <section v-else class="card" aria-labelledby="lessons-heading">
      <h2 id="lessons-heading">Einträge der Klasse {{ className }}</h2>
      <div class="table-wrapper">
        <table>
          <caption class="sr-only">
            Unterrichtsstunden der Klasse
            {{
              className
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">Datum</th>
              <th scope="col">Std.</th>
              <th scope="col">Fach</th>
              <th scope="col">Thema</th>
              <th scope="col">Hausaufgabe</th>
              <th scope="col">Aktionen</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="lesson in lessons" :key="lesson.id" data-test="lesson-row">
              <td>{{ formatDateDe(lesson.date) }}</td>
              <td>{{ lesson.period }}</td>
              <td>{{ lesson.subject }}</td>
              <td>{{ lesson.topic }}</td>
              <td>{{ lesson.homework || '–' }}</td>
              <td class="row-actions">
                <button
                  type="button"
                  class="btn btn-sm"
                  :aria-expanded="openLesson?.id === lesson.id"
                  data-test="attendance-btn"
                  @click="toggleAttendance(lesson)"
                >
                  Anwesenheit
                </button>
                <button type="button" class="btn btn-sm" @click="startEdit(lesson)">
                  Bearbeiten
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-danger"
                  data-test="lesson-delete"
                  @click="onDelete(lesson)"
                >
                  Löschen
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="openLesson" class="card" aria-labelledby="attendance-heading" aria-live="polite">
      <h2 id="attendance-heading">
        Anwesenheit: {{ openLesson.subject }}, {{ formatDateDe(openLesson.date) }},
        {{ openLesson.period }}. Stunde
      </h2>
      <LoadingSpinner v-if="attendanceLoading" label="Lade Anwesenheit …" />
      <p v-else-if="attendanceError" class="alert alert-error" role="alert">
        {{ attendanceError }}
      </p>
      <p v-else-if="!openLesson.attendance.length" class="empty-state">
        Diese Klasse hat keine Schüler.
      </p>
      <div v-else class="table-wrapper">
        <table>
          <caption class="sr-only">
            Anwesenheit je Schüler
          </caption>
          <thead>
            <tr>
              <th scope="col">Schüler</th>
              <th scope="col">Status</th>
              <th scope="col">Notiz</th>
              <th scope="col"><span class="sr-only">Speichern</span></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in openLesson.attendance"
              :key="row.studentId"
              data-test="attendance-row"
            >
              <td>{{ row.studentName }}</td>
              <td>
                <label class="sr-only" :for="`att-status-${row.studentId}`">
                  Status von {{ row.studentName }}
                </label>
                <select :id="`att-status-${row.studentId}`" v-model="row.status">
                  <option :value="null" disabled>nicht erfasst</option>
                  <option v-for="st in STUDENT_STATUSES" :key="st" :value="st">{{ st }}</option>
                </select>
              </td>
              <td>
                <label class="sr-only" :for="`att-note-${row.studentId}`">
                  Notiz zu {{ row.studentName }}
                </label>
                <input :id="`att-note-${row.studentId}`" v-model="row.note" type="text" />
              </td>
              <td>
                <button
                  type="button"
                  class="btn btn-sm btn-primary"
                  :disabled="savingStudentId === row.studentId"
                  @click="saveAttendance(row)"
                >
                  Speichern
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <form
      id="lesson-form"
      class="card lesson-form"
      novalidate
      aria-labelledby="lesson-form-heading"
      @submit.prevent="onSubmit"
    >
      <h2 id="lesson-form-heading">
        {{ editingId ? 'Eintrag bearbeiten' : `Neuer Eintrag für Klasse ${className}` }}
      </h2>
      <p v-if="formError" class="alert alert-error" role="alert">{{ formError }}</p>
      <div class="field-row">
        <div class="field">
          <label for="ls-subject">Fach *</label>
          <input id="ls-subject" v-model="form.subject" type="text" minlength="2" required />
        </div>
        <div class="field">
          <label for="ls-date">Datum *</label>
          <input id="ls-date" v-model="form.date" type="date" required />
        </div>
        <div class="field">
          <label for="ls-period">Stunde *</label>
          <input id="ls-period" v-model="form.period" type="number" min="1" max="10" required />
        </div>
      </div>
      <div class="field">
        <label for="ls-topic">Thema *</label>
        <input id="ls-topic" v-model="form.topic" type="text" required />
      </div>
      <div class="field">
        <label for="ls-homework">Hausaufgabe</label>
        <textarea id="ls-homework" v-model="form.homework" rows="2"></textarea>
      </div>
      <div class="actions">
        <button type="submit" class="btn btn-primary" :disabled="saving || !filter.classId">
          {{ editingId ? 'Speichern' : 'Eintrag anlegen' }}
        </button>
        <button v-if="editingId" type="button" class="btn" @click="resetForm">Abbrechen</button>
      </div>
    </form>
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
  align-items: end;
}

.error-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.lesson-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.field-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 0.9rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
</style>
