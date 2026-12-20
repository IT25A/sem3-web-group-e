<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import {
  addClassStudent,
  createClass,
  deleteClass,
  listClasses,
  listClassStudents,
} from '../api/classes'
import { formatApiError } from '../api/client'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { canManageSchool } from '../stores/auth'
import { showToast } from '../stores/toast'
import { formatDateDe, getLocalTodayIso, isValidEmail } from '../utils/format'

const classes = ref([])
const loading = ref(false)
const error = ref('')

const newClassName = ref('')
const classError = ref('')
const creatingClass = ref(false)

const selectedId = ref(null)
const students = ref([])
const studentsLoading = ref(false)
const studentsError = ref('')

const studentForm = reactive({ name: '', birthdate: '', email: '' })
const studentFormError = ref('')
const addingStudent = ref(false)

const selectedClass = computed(() => classes.value.find((c) => c.id === selectedId.value) ?? null)
const today = getLocalTodayIso()

let studentsSeq = 0

/** Lädt alle Klassen (GET /classes). */
async function loadClasses() {
  loading.value = true
  error.value = ''
  try {
    classes.value = await listClasses()
  } catch (err) {
    error.value = formatApiError(err, 'Klassen konnten nicht geladen werden.')
  } finally {
    loading.value = false
  }
}

/**
 * Lädt die Schüler der gewählten Klasse (GET /classes/:id/students).
 * Antworten für eine zwischenzeitlich gewechselte Klasse werden verworfen.
 */
async function loadStudents() {
  const seq = ++studentsSeq
  if (!selectedId.value) return
  studentsLoading.value = true
  studentsError.value = ''
  try {
    const res = await listClassStudents(selectedId.value, { limit: 100 })
    if (seq === studentsSeq) students.value = res.items
  } catch (err) {
    if (seq === studentsSeq) {
      students.value = []
      studentsError.value = formatApiError(err, 'Schüler konnten nicht geladen werden.')
    }
  } finally {
    if (seq === studentsSeq) studentsLoading.value = false
  }
}

/**
 * Wählt eine Klasse aus und zeigt ihre Schüler.
 * @param {number} id Klassen-ID
 */
async function selectClass(id) {
  selectedId.value = id
  studentFormError.value = ''
  await loadStudents()
}

/** Legt eine neue Klasse an (POST /classes). */
async function onCreateClass() {
  classError.value = ''
  if (!/^\d{1,2}[a-z]$/i.test(newClassName.value.trim())) {
    classError.value = 'Klassenname muss aus Jahrgang und Buchstabe bestehen (z. B. 7d, 10c).'
    return
  }
  creatingClass.value = true
  try {
    const created = await createClass(newClassName.value)
    showToast(`Klasse ${created.name} wurde angelegt.`)
    newClassName.value = ''
    await loadClasses()
    await selectClass(created.id)
  } catch (err) {
    classError.value = formatApiError(err, 'Klasse konnte nicht angelegt werden.')
  } finally {
    creatingClass.value = false
  }
}

/** Legt einen Schüler direkt in der gewählten Klasse an (POST /classes/:id/students). */
async function onAddStudent() {
  studentFormError.value = ''
  if (studentForm.name.trim().length < 2) {
    studentFormError.value = 'Name muss mindestens 2 Zeichen lang sein.'
  } else if (!studentForm.birthdate) {
    studentFormError.value = 'Bitte ein Geburtsdatum angeben.'
  } else if (studentForm.email.trim() && !isValidEmail(studentForm.email)) {
    studentFormError.value = 'Bitte eine gültige E-Mail-Adresse angeben.'
  }
  if (studentFormError.value) return
  addingStudent.value = true
  try {
    const created = await addClassStudent(selectedId.value, {
      name: studentForm.name.trim(),
      birthdate: studentForm.birthdate,
      email: studentForm.email.trim(),
    })
    showToast(`${created.name} wurde zu ${selectedClass.value.name} hinzugefügt.`)
    Object.assign(studentForm, { name: '', birthdate: '', email: '' })
    await Promise.all([loadStudents(), loadClasses()])
  } catch (err) {
    studentFormError.value = formatApiError(err, 'Schüler konnte nicht hinzugefügt werden.')
  } finally {
    addingStudent.value = false
  }
}

/** Löscht die gewählte (leere) Klasse nach Rückfrage (DELETE /classes/:id). */
async function onDeleteClass() {
  const cls = selectedClass.value
  if (!cls || !confirm(`Klasse ${cls.name} wirklich löschen?`)) return
  try {
    await deleteClass(cls.id)
    showToast(`Klasse ${cls.name} wurde gelöscht.`)
    selectedId.value = null
    students.value = []
    await loadClasses()
  } catch (err) {
    showToast(formatApiError(err, 'Klasse konnte nicht gelöscht werden.'), 'error')
  }
}

onMounted(loadClasses)
</script>

<template>
  <main id="main-content">
    <div class="page-header">
      <div>
        <h1>Klassen</h1>
        <p class="page-subtitle">Klassen verwalten und die Schüler einer Klasse einsehen.</p>
      </div>
    </div>

    <LoadingSpinner v-if="loading" label="Lade Klassen …" />
    <div v-else-if="error" class="alert alert-error error-row" role="alert">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-sm" @click="loadClasses">Erneut laden</button>
    </div>

    <div v-else class="classes-layout">
      <section class="card" aria-labelledby="classes-heading">
        <h2 id="classes-heading">Alle Klassen</h2>
        <ul class="class-list">
          <li v-for="c in classes" :key="c.id">
            <button
              type="button"
              class="class-btn"
              :class="{ active: c.id === selectedId }"
              :aria-pressed="c.id === selectedId"
              data-test="class-btn"
              @click="selectClass(c.id)"
            >
              <strong>{{ c.name }}</strong>
              <span class="pill">{{ c.studentCount }} Schüler</span>
            </button>
          </li>
        </ul>

        <form v-if="canManageSchool" class="inline-form" novalidate @submit.prevent="onCreateClass">
          <div class="field">
            <label for="class-name">Neue Klasse</label>
            <input
              id="class-name"
              v-model="newClassName"
              type="text"
              maxlength="3"
              placeholder="z. B. 7d"
              autocomplete="off"
            />
          </div>
          <button type="submit" class="btn btn-primary" :disabled="creatingClass">Anlegen</button>
          <p v-if="classError" class="alert alert-error" role="alert">{{ classError }}</p>
        </form>
      </section>

      <section class="card" aria-labelledby="class-students-heading" aria-live="polite">
        <template v-if="!selectedClass">
          <h2 id="class-students-heading">Schüler</h2>
          <p class="empty-state">Wähle links eine Klasse aus.</p>
        </template>
        <template v-else>
          <h2 id="class-students-heading">Klasse {{ selectedClass.name }}</h2>
          <button
            v-if="canManageSchool && selectedClass.studentCount === 0"
            type="button"
            class="btn btn-sm btn-danger delete-class"
            @click="onDeleteClass"
          >
            Leere Klasse löschen
          </button>
          <LoadingSpinner v-if="studentsLoading" label="Lade Schüler …" />
          <p v-else-if="studentsError" class="alert alert-error" role="alert">
            {{ studentsError }}
          </p>
          <p v-else-if="!students.length" class="empty-state" data-test="no-students">
            Diese Klasse hat noch keine Schüler.
          </p>
          <div v-else class="table-wrapper">
            <table>
              <caption class="sr-only">
                Schüler der Klasse
                {{
                  selectedClass.name
                }}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Geburtsdatum</th>
                  <th scope="col">Anwesenheit (heute)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="s in students" :key="s.id" data-test="class-student">
                  <td>
                    <RouterLink :to="`/students/${s.id}`">{{ s.name }}</RouterLink>
                  </td>
                  <td>{{ formatDateDe(s.birthdate) }}</td>
                  <td><StatusBadge :status="s.status" /></td>
                </tr>
              </tbody>
            </table>
          </div>

          <form
            v-if="canManageSchool"
            class="student-form"
            novalidate
            aria-labelledby="add-student-heading"
            @submit.prevent="onAddStudent"
          >
            <h3 id="add-student-heading">Schüler zu {{ selectedClass.name }} hinzufügen</h3>
            <p v-if="studentFormError" class="alert alert-error" role="alert">
              {{ studentFormError }}
            </p>
            <div class="field-row">
              <div class="field">
                <label for="cs-name">Name *</label>
                <input id="cs-name" v-model="studentForm.name" type="text" minlength="2" required />
              </div>
              <div class="field">
                <label for="cs-birthdate">Geburtsdatum *</label>
                <input
                  id="cs-birthdate"
                  v-model="studentForm.birthdate"
                  type="date"
                  :max="today"
                  required
                />
              </div>
              <div class="field">
                <label for="cs-email">E-Mail</label>
                <input id="cs-email" v-model="studentForm.email" type="email" />
              </div>
            </div>
            <div>
              <button type="submit" class="btn btn-primary" :disabled="addingStudent">
                Hinzufügen
              </button>
            </div>
          </form>
        </template>
      </section>
    </div>
  </main>
</template>

<style scoped>
.classes-layout {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) minmax(0, 2.2fr);
  gap: 1.25rem;
  align-items: start;
}

@media (max-width: 760px) {
  .classes-layout {
    grid-template-columns: 1fr;
  }
}

.error-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.class-list {
  list-style: none;
  padding: 0;
  margin: 0.75rem 0 1rem;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
  gap: 0.5rem;
}

.class-btn {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.3rem;
  padding: 0.6rem 0.75rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background: var(--color-surface-muted);
  color: var(--color-text);
  transition: background-color var(--transition-fast);
}

.class-btn:hover {
  background: var(--color-surface-hover);
}

.class-btn.active {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
}

.inline-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.75rem;
}

.inline-form .alert {
  flex-basis: 100%;
}

.delete-class {
  margin-top: 0.5rem;
}

.student-form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  margin-top: 1.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--color-border);
}

.field-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 0.9rem;
}
</style>
