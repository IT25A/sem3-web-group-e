<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { register } from '../api/auth'
import { formatApiError } from '../api/client'
import { setSession } from '../stores/auth'
import { showToast } from '../stores/toast'
import { isValidEmail } from '../utils/format'

const router = useRouter()

const form = reactive({
  name: '',
  email: '',
  subject: '',
  password: '',
  passwordConfirm: '',
})

const loading = ref(false)
const error = ref('')

/**
 * Prüft alle Registrierungsfelder.
 * @returns {string} Fehlermeldung oder leerer String
 */
function validate() {
  if (form.name.trim().length < 2) return 'Name muss mindestens 2 Zeichen lang sein.'
  if (!isValidEmail(form.email)) {
    return 'Bitte eine gültige E-Mail-Adresse angeben.'
  }
  if (form.subject.trim().length < 2) return 'Bitte ein Unterrichtsfach angeben.'
  if (form.password.length < 6) return 'Passwort muss mindestens 6 Zeichen lang sein.'
  if (form.password !== form.passwordConfirm) return 'Passwörter stimmen nicht überein.'
  return ''
}

/** Validiert die Eingaben und registriert einen neuen Lehrer. */
async function onSubmit() {
  error.value = validate()
  if (error.value) return

  loading.value = true
  try {
    const session = await register({
      name: form.name.trim(),
      email: form.email.trim(),
      subject: form.subject.trim(),
      password: form.password,
    })
    setSession(session)
    showToast(`Konto erstellt. Willkommen, ${session.user.name}!`)
    await router.push('/students')
  } catch (err) {
    error.value = formatApiError(err, 'Registrierung fehlgeschlagen.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main id="main-content" class="auth-page">
    <section class="card auth-card">
      <div>
        <h1>Registrierung</h1>
        <p class="page-subtitle">
          Neues Lehrkraft-Konto für SchulKompass anlegen. Pflichtfelder sind mit * markiert.
        </p>
      </div>

      <form class="auth-form" novalidate @submit.prevent="onSubmit">
        <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>

        <div class="field">
          <label for="reg-name">Name *</label>
          <input
            id="reg-name"
            v-model="form.name"
            type="text"
            minlength="2"
            autocomplete="name"
            required
          />
        </div>

        <div class="field">
          <label for="reg-email">E-Mail *</label>
          <input id="reg-email" v-model="form.email" type="email" autocomplete="email" required />
        </div>

        <div class="field">
          <label for="reg-subject">Fach *</label>
          <input id="reg-subject" v-model="form.subject" type="text" minlength="2" required />
        </div>

        <div class="field">
          <label for="reg-password">Passwort *</label>
          <input
            id="reg-password"
            v-model="form.password"
            type="password"
            minlength="6"
            autocomplete="new-password"
            required
          />
        </div>

        <div class="field">
          <label for="reg-password-confirm">Passwort bestätigen *</label>
          <input
            id="reg-password-confirm"
            v-model="form.passwordConfirm"
            type="password"
            minlength="6"
            autocomplete="new-password"
            required
          />
        </div>

        <div class="actions">
          <button type="submit" class="btn btn-primary" :disabled="loading">Konto erstellen</button>
          <RouterLink to="/login">Bereits registriert? Login</RouterLink>
        </div>
      </form>
    </section>
  </main>
</template>

<style scoped>
.auth-page {
  align-items: center;
}

.auth-card {
  width: 100%;
  max-width: 28rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: center;
  margin-top: 0.35rem;
}
</style>
