<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { login } from '../api/auth'
import { setSession } from '../stores/auth'

const route = useRoute()
const router = useRouter()

const form = reactive({
  email: '',
  password: '',
})

const loading = ref(false)
const error = ref('')

/** Validiert die Eingaben und meldet den Benutzer an. */
async function onSubmit() {
  error.value = ''
  const email = form.email.trim()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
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
    const redirect = route.query.redirect
    const target =
      typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
        ? redirect
        : '/students'
    await router.push(target)
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main>
    <h1>Login</h1>
    <p class="hint">Demo-Zugang: <code>lehrer@schule.de</code> / <code>schulkompass123</code></p>

    <form class="auth-form" novalidate @submit.prevent="onSubmit">
      <p v-if="error" class="error" role="alert">{{ error }}</p>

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
        <button type="submit" :disabled="loading">Anmelden</button>
        <RouterLink to="/register">Noch kein Konto? Registrieren</RouterLink>
      </div>
    </form>
  </main>
</template>

<style scoped>
.hint {
  margin: 0.5rem 0 1rem;
  font-size: 0.9rem;
}
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  max-width: 26rem;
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
