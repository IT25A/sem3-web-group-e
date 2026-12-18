<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { login } from '../api/auth'
import { formatApiError, USE_MOCK } from '../api/client'
import { setSession } from '../stores/auth'
import { showToast } from '../stores/toast'
import { isValidEmail } from '../utils/format'

const route = useRoute()
const router = useRouter()

const form = reactive({
  email: '',
  password: '',
})

const loading = ref(false)
const error = ref('')

/** Trägt die Demo-Zugangsdaten bequem in das Formular ein. */
function fillDemo() {
  form.email = 'lehrer@schule.de'
  form.password = 'schulkompass123'
  error.value = ''
}

/** Validiert die Eingaben und meldet den Benutzer an. */
async function onSubmit() {
  error.value = ''
  const email = form.email.trim()
  if (!isValidEmail(email)) {
    error.value = 'Bitte eine gültige E-Mail-Adresse angeben.'
    return
  }
  if (!form.password) {
    error.value = 'Bitte ein Passwort eingeben.'
    return
  }

  loading.value = true
  try {
    const session = await login({ email, password: form.password })
    setSession(session)
    showToast(`Willkommen zurück, ${session.user.name}.`)
    const redirect = route.query.redirect
    const target =
      typeof redirect === 'string' &&
      redirect.startsWith('/') &&
      !redirect.startsWith('//') &&
      !redirect.startsWith('/\\')
        ? redirect
        : '/students'
    await router.push(target)
  } catch (err) {
    error.value = formatApiError(err, 'Anmeldung fehlgeschlagen.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main id="main-content" class="auth-page">
    <section class="card auth-card">
      <div>
        <h1>Login</h1>
        <p class="page-subtitle">Pflichtfelder sind mit * markiert.</p>
      </div>
      <div v-if="USE_MOCK" class="hint-box">
        <p class="hint">
          Demo-Zugang: <code>lehrer@schule.de</code> / <code>schulkompass123</code>
        </p>
        <button type="button" class="btn btn-sm" @click="fillDemo">Demo-Daten ausfüllen</button>
      </div>

      <form class="auth-form" novalidate @submit.prevent="onSubmit">
        <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>

        <div class="field">
          <label for="login-email">E-Mail *</label>
          <input id="login-email" v-model="form.email" type="email" autocomplete="email" required />
        </div>

        <div class="field">
          <label for="login-password">Passwort *</label>
          <input
            id="login-password"
            v-model="form.password"
            type="password"
            autocomplete="current-password"
            required
          />
        </div>

        <div class="actions">
          <button type="submit" class="btn btn-primary" :disabled="loading">Anmelden</button>
          <RouterLink to="/register">Noch kein Konto? Registrieren</RouterLink>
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

.hint-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.7rem 0.85rem;
  border-radius: var(--radius-sm);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
}

.hint {
  font-size: 0.88rem;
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
