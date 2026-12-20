<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { listClasses } from '../api/classes'
import { formatApiError } from '../api/client'
import {
  createStudent,
  getStudent,
  STUDENT_CLASSES,
  STUDENT_STATUSES,
  updateStudent,
} from '../api/students'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { showToast } from '../stores/toast'
import { getLocalTodayIso, isValidEmail } from '../utils/format'

const route = useRoute()
const router = useRouter()

const isEdit = computed(() => Boolean(route.params.id))
const today = computed(() => getLocalTodayIso())
const availableClasses = ref([...STUDENT_CLASSES])
const classOptions = computed(() =>
  form.class && !availableClasses.value.includes(form.class)
    ? [...availableClasses.value, form.class]
    : availableClasses.value,
)

const form = reactive({
  name: '',
  class: STUDENT_CLASSES[0],
  birthdate: '',
  email: '',
  status: STUDENT_STATUSES[0],
})

const loading = ref(false)
const saving = ref(false)
const loadFailed = ref(false)
const error = ref('')
const validationError = ref('')

let requestSeq = 0

/**
 * Prüft die Formulareingaben und gibt bei Fehlern eine Meldung zurück.
 * @returns {string} Fehlermeldung oder leerer String bei Erfolg
 */
function validate() {
  if (form.name.trim().length < 2) return 'Name muss mindestens 2 Zeichen lang sein.'
  if (!form.class) return 'Bitte eine Klasse auswählen.'
  if (!form.birthdate) return 'Bitte ein Geburtsdatum angeben.'
  if (form.birthdate > getLocalTodayIso()) return 'Geburtsdatum darf nicht in der Zukunft liegen.'
  const email = form.email.trim()
  if (email && !isValidEmail(email)) {
    return 'Bitte eine gültige E-Mail-Adresse angeben.'
  }
  if (!form.status) return 'Bitte die Anwesenheit auswählen.'
  return ''
}

/** Setzt alle Formularfelder und Fehlermeldungen zurück. */
function resetForm() {
  form.name = ''
  form.class = availableClasses.value[0] ?? STUDENT_CLASSES[0]
  form.birthdate = ''
  form.email = ''
  form.status = STUDENT_STATUSES[0]
  loadFailed.value = false
  error.value = ''
  validationError.value = ''
}

/** Lädt die verfügbaren Klassennamen aus der API; bei Fehler bleibt die Standardliste aktiv. */
async function loadClasses() {
  try {
    const list = await listClasses()
    if (Array.isArray(list) && list.length) {
      availableClasses.value = list.map((c) => c.name)
    }
  } catch {
    // Fallback auf STUDENT_CLASSES
  }
}

/** Lädt im Bearbeiten-Modus die vorhandenen Schülerdaten. */
async function loadStudent() {
  const seq = ++requestSeq
  resetForm()
  if (!isEdit.value) {
    loading.value = false
    return
  }
  loading.value = true
  try {
    const student = await getStudent(route.params.id)
    if (seq !== requestSeq) return
    form.name = student.name
    form.class = student.class
    form.birthdate = student.birthdate
    form.email = student.email ?? ''
    form.status = student.status
  } catch (err) {
    if (seq !== requestSeq) return
    loadFailed.value = true
    error.value = formatApiError(err, 'Schüler konnte nicht geladen werden.')
  } finally {
    if (seq === requestSeq) {
      loading.value = false
    }
  }
}

/** Validiert und speichert das Formular (Anlegen oder Bearbeiten). */
async function onSubmit() {
  validationError.value = validate()
  if (validationError.value) return

  saving.value = true
  error.value = ''
  const payload = {
    name: form.name.trim(),
    class: form.class,
    birthdate: form.birthdate,
    email: form.email.trim(),
    status: form.status,
  }

  try {
    if (isEdit.value) {
      await updateStudent(Number(route.params.id), payload)
      showToast(`${payload.name} wurde aktualisiert.`)
    } else {
      await createStudent(payload)
      showToast(`${payload.name} wurde angelegt.`)
    }
    await router.push('/students')
  } catch (err) {
    error.value = formatApiError(err, 'Schüler konnte nicht gespeichert werden.')
  } finally {
    saving.value = false
  }
}

watch(() => route.params.id, loadStudent)
onMounted(() => {
  loadClasses()
  loadStudent()
})
</script>

<template>
  <main id="main-content">
    <div class="page-header">
      <div>
        <h1>{{ isEdit ? 'Schüler bearbeiten' : 'Schüler anlegen' }}</h1>
        <p class="page-subtitle">Pflichtfelder sind mit * markiert.</p>
      </div>
    </div>

    <LoadingSpinner v-if="loading" label="Lade Schülerdaten …" />

    <section v-else-if="loadFailed" class="card">
      <h2>Schüler nicht geladen</h2>
      <p class="alert alert-error" role="alert">{{ error }}</p>
      <div class="actions">
        <RouterLink to="/students" class="btn">Zurück zur Liste</RouterLink>
      </div>
    </section>

    <form v-else class="student-form card" novalidate @submit.prevent="onSubmit">
      <p v-if="validationError" class="alert alert-error" role="alert">{{ validationError }}</p>
      <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>

      <div class="field">
        <label for="student-name">Name *</label>
        <input id="student-name" v-model="form.name" type="text" minlength="2" required />
      </div>

      <div class="field-row">
        <div class="field">
          <label for="student-class">Klasse *</label>
          <select id="student-class" v-model="form.class" required>
            <option v-for="c in classOptions" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>

        <div class="field">
          <label for="student-status">Anwesenheit (heute) *</label>
          <select id="student-status" v-model="form.status" required>
            <option v-for="st in STUDENT_STATUSES" :key="st" :value="st">{{ st }}</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label for="student-birthdate">Geburtsdatum *</label>
        <input id="student-birthdate" v-model="form.birthdate" type="date" :max="today" required />
      </div>

      <div class="field">
        <label for="student-email">E-Mail</label>
        <input id="student-email" v-model="form.email" type="email" />
      </div>

      <div class="actions">
        <button type="submit" class="btn btn-primary" :disabled="saving">
          {{ isEdit ? 'Speichern' : 'Anlegen' }}
        </button>
        <RouterLink to="/students" class="btn">Abbrechen</RouterLink>
      </div>
    </form>
  </main>
</template>

<style scoped>
.student-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  max-width: 34rem;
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
  align-items: center;
  margin-top: 0.35rem;
}
</style>
