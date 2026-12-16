<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { register } from '../api/auth'
import { setSession } from '../stores/auth'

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
  const email = form.email.trim()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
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
      name: form.name,
      email: form.email,
      subject: form.subject,
      password: form.password,
    })
    setSession(session)
    await router.push('/students')
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Registrierung fehlgeschlagen.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main>
    <h1>Registrierung</h1>

    <form class="auth-form" novalidate @submit.prevent="onSubmit">
      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <div class="field">
        <label for="reg-name">Name *</label>
        <input id="reg-name" v-model="form.name" type="text" autocomplete="name" required />
      </div>

      <div class="field">
        <label for="reg-email">E-Mail *</label>
        <input id="reg-email" v-model="form.email" type="email" autocomplete="email" required />
      </div>

      <div class="field">
        <label for="reg-subject">Fach *</label>
        <input id="reg-subject" v-model="form.subject" type="text" required />
      </div>

      <div class="field">
        <label for="reg-password">Passwort *</label>
        <input
          id="reg-password"
          v-model="form.password"
          type="password"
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
          autocomplete="new-password"
          required
        />
      </div>

      <div class="actions">
        <button type="submit" :disabled="loading">Konto erstellen</button>
        <RouterLink to="/login">Bereits registriert? Login</RouterLink>
      </div>
    </form>
  </main>
</template>

<style scoped>
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  max-width: 26rem;
  margin-top: 1rem;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.field input {
  padding: 0.45rem;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: center;
  margin-top: 0.5rem;
}
.error {
  color: var(--color-error);
}
</style>
