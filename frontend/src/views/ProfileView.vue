<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { authState, clearSession } from '../stores/auth'

const THEME_KEY = 'schulkompass.theme'
const router = useRouter()

const theme = ref(localStorage.getItem(THEME_KEY) ?? 'light')

/** Übernimmt das gewählte Farbschema und speichert es im LocalStorage. */
function applyTheme(nextTheme) {
  theme.value = nextTheme
  localStorage.setItem(THEME_KEY, nextTheme)
  document.documentElement.dataset.theme = nextTheme
}

/** Meldet den Benutzer ab und leitet zur Login-Seite weiter. */
async function onLogout() {
  clearSession()
  await router.push('/login')
}
</script>

<template>
  <main>
    <h1>Profil</h1>

    <dl v-if="authState.user" class="profile-details">
      <dt>Name</dt>
      <dd>{{ authState.user.name }}</dd>
      <dt>E-Mail</dt>
      <dd>{{ authState.user.email }}</dd>
      <dt>Fach</dt>
      <dd>{{ authState.user.subject }}</dd>
      <dt>Rolle</dt>
      <dd>{{ authState.user.role }}</dd>
    </dl>

    <section class="theme-box">
      <h2>Darstellung</h2>
      <div class="theme-actions">
        <button type="button" :aria-pressed="theme === 'light'" @click="applyTheme('light')">
          Hell
        </button>
        <button type="button" :aria-pressed="theme === 'dark'" @click="applyTheme('dark')">
          Dunkel
        </button>
      </div>
    </section>

    <button type="button" class="logout-btn" @click="onLogout">Logout</button>
  </main>
</template>

<style scoped>
.profile-details {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.4rem 1.2rem;
  margin: 1rem 0 1.5rem;
}
.profile-details dt {
  font-weight: 600;
}
.theme-box {
  margin-bottom: 1.5rem;
}
.theme-actions {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.5rem;
}
.theme-actions button[aria-pressed='true'] {
  font-weight: 700;
  text-decoration: underline;
}
</style>
