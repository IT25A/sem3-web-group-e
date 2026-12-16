<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  createStudent,
  getStudent,
  STUDENT_CLASSES,
  STUDENT_STATUSES,
  updateStudent,
} from '../api/students'

const route = useRoute()
const router = useRouter()

const isEdit = computed(() => Boolean(route.params.id))

const form = reactive({
  name: '',
  class: STUDENT_CLASSES[0],
  birthdate: '',
  email: '',
  status: STUDENT_STATUSES[0],
})

const loading = ref(false)
const saving = ref(false)
const error = ref('')
const validationError = ref('')

/**
 * Prüft die Formulareingaben und gibt bei Fehlern eine Meldung zurück.
 * @returns {string} Fehlermeldung oder leerer String bei Erfolg
 */
function validate() {
  if (form.name.trim().length < 2) return 'Name muss mindestens 2 Zeichen lang sein.'
  if (!form.class) return 'Bitte eine Klasse auswählen.'
  if (!form.birthdate) return 'Bitte ein Geburtsdatum angeben.'
  const email = form.email.trim()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Bitte eine gültige E-Mail-Adresse angeben.'
  }
  if (!form.status) return 'Bitte die Anwesenheit auswählen.'
  return ''
}

/** Setzt alle Formularfelder und Fehlermeldungen zurück. */
function resetForm() {
  form.name = ''
  form.class = STUDENT_CLASSES[0]
  form.birthdate = ''
  form.email = ''
  form.status = STUDENT_STATUSES[0]
  error.value = ''
  validationError.value = ''
}

/** Lädt im Bearbeiten-Modus die vorhandenen Schülerdaten. */
async function loadStudent() {
  resetForm()
  if (!isEdit.value) return
  loading.value = true
  try {
    const student = await getStudent(route.params.id)
    form.name = student.name
    form.class = student.class
    form.birthdate = student.birthdate
    form.email = student.email ?? ''
    form.status = student.status
  } catch {
    error.value = 'Schüler konnte nicht geladen werden.'
  } finally {
    loading.value = false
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
    } else {
      await createStudent(payload)
    }
    await router.push('/students')
  } catch {
    error.value = 'Schüler konnte nicht gespeichert werden.'
  } finally {
    saving.value = false
  }
}

watch(() => route.params.id, loadStudent)
onMounted(loadStudent)
</script>

<template>
  <main>
    <h1>{{ isEdit ? 'Schüler bearbeiten' : 'Schüler anlegen' }}</h1>

    <p v-if="loading" role="status">Lade …</p>
    <p v-else-if="error && isEdit && !form.name" role="alert">{{ error }}</p>

    <form v-else class="student-form" novalidate @submit.prevent="onSubmit">
      <p v-if="validationError" class="error" role="alert">{{ validationError }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <div class="field">
        <label for="student-name">Name *</label>
        <input id="student-name" v-model="form.name" type="text" required />
      </div>

      <div class="field">
        <label for="student-class">Klasse *</label>
        <select id="student-class" v-model="form.class" required>
          <option v-for="c in STUDENT_CLASSES" :key="c" :value="c">{{ c }}</option>
        </select>
      </div>

      <div class="field">
        <label for="student-birthdate">Geburtsdatum *</label>
        <input id="student-birthdate" v-model="form.birthdate" type="date" required />
      </div>

      <div class="field">
        <label for="student-email">E-Mail</label>
        <input id="student-email" v-model="form.email" type="email" />
      </div>

      <div class="field">
        <label for="student-status">Anwesenheit (heute) *</label>
        <select id="student-status" v-model="form.status" required>
          <option v-for="st in STUDENT_STATUSES" :key="st" :value="st">{{ st }}</option>
        </select>
      </div>

      <div class="actions">
        <button type="submit" :disabled="saving">
          {{ isEdit ? 'Speichern' : 'Anlegen' }}
        </button>
        <RouterLink to="/students">Abbrechen</RouterLink>
      </div>
    </form>
  </main>
</template>

<style scoped>
.student-form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  max-width: 28rem;
  margin-top: 1rem;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.field input,
.field select {
  padding: 0.45rem;
}
.actions {
  display: flex;
  gap: 1rem;
  align-items: center;
  margin-top: 0.5rem;
}
.error {
  color: var(--color-error);
}
</style>
