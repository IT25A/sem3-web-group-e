<script setup>
import { onMounted } from 'vue'
import { RouterLink, RouterView, useRouter } from 'vue-router'
import { clearSession, isAuthenticated } from './stores/auth'

const router = useRouter()

/** Springt per Tastatur direkt zum Hauptinhalt (Skip-Link). */
function skipToMain() {
  const main = document.querySelector('main')
  if (!main) return
  main.setAttribute('tabindex', '-1')
  main.focus()
}

/** Meldet den Benutzer über die Navigation ab und leitet zum Login weiter. */
async function onLogout() {
  clearSession()
  await router.push('/login')
}

onMounted(() => {
  const savedTheme = localStorage.getItem('schulkompass.theme')
  if (savedTheme) {
    document.documentElement.dataset.theme = savedTheme
  }
})
</script>

<template>
  <a href="#" class="skip-link" @click.prevent="skipToMain">Zum Inhalt springen</a>
  <header>
    <nav aria-label="Hauptnavigation">
      <RouterLink to="/">Start</RouterLink>
      <RouterLink to="/students">Schüler</RouterLink>
      <RouterLink to="/saved">Gespeichert</RouterLink>
      <RouterLink to="/stats">Statistik</RouterLink>
      <template v-if="isAuthenticated">
        <RouterLink to="/profile">Profil</RouterLink>
        <button type="button" class="nav-logout" @click="onLogout">Logout</button>
      </template>
      <template v-else>
        <RouterLink to="/login">Login</RouterLink>
        <RouterLink to="/register">Registrieren</RouterLink>
      </template>
    </nav>
  </header>
  <RouterView />
  <footer>
    <RouterLink to="/about">Info</RouterLink>
    <RouterLink to="/imprint">Impressum</RouterLink>
  </footer>
</template>

<style scoped>
nav,
footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
}
.nav-logout {
  font: inherit;
  padding: 0.2rem 0.5rem;
  cursor: pointer;
}
footer {
  margin-top: 2rem;
  border-top: 1px solid #8884;
  font-size: 0.9rem;
}
</style>
