<script setup>
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { authState, clearSession } from '../stores/auth'
import { currentTheme, initTheme, setTheme } from '../stores/theme'
import { showToast } from '../stores/toast'

const router = useRouter()

const initials = computed(() => {
  if (!authState.user?.name) return 'L'
  return authState.user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
})

/**
 * Übernimmt das gewählte Farbschema und speichert es im LocalStorage.
 * @param {'light' | 'dark'} nextTheme Gewünschtes Farbschema
 */
function applyTheme(nextTheme) {
  setTheme(nextTheme)
}

/** Meldet den Benutzer ab und leitet zur Login-Seite weiter. */
async function onLogout() {
  clearSession()
  showToast('Erfolgreich abgemeldet.', 'info')
  await router.push('/login')
}

onMounted(() => {
  initTheme()
})
</script>

<template>
  <main id="main-content">
    <div class="page-header">
      <h1>Profil</h1>
    </div>

    <section class="card profile-card">
      <div v-if="authState.user" class="profile-head">
        <div class="avatar" aria-hidden="true">{{ initials }}</div>
        <div>
          <h2>{{ authState.user.name }}</h2>
          <span class="pill">{{ authState.user.role }}</span>
        </div>
      </div>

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

      <section class="theme-box" aria-labelledby="theme-heading">
        <h2 id="theme-heading">Darstellung</h2>
        <p class="page-subtitle">
          Die Theme-Einstellung wird lokal im Browser gespeichert (<code>schulkompass.theme</code>).
        </p>
        <div class="theme-actions">
          <button
            type="button"
            class="btn"
            :class="{ 'btn-primary': currentTheme === 'light' }"
            :aria-pressed="currentTheme === 'light'"
            @click="applyTheme('light')"
          >
            Hell
          </button>
          <button
            type="button"
            class="btn"
            :class="{ 'btn-primary': currentTheme === 'dark' }"
            :aria-pressed="currentTheme === 'dark'"
            @click="applyTheme('dark')"
          >
            Dunkel
          </button>
        </div>
      </section>

      <div>
        <button type="button" class="btn btn-danger logout-btn" @click="onLogout">Logout</button>
      </div>
    </section>
  </main>
</template>

<style scoped>
.profile-card {
  max-width: 34rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.profile-head {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.avatar {
  width: 3rem;
  height: 3rem;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-weight: 700;
  background: var(--color-accent-soft);
  color: var(--color-accent);
  border: 1px solid var(--color-border);
}

.profile-details {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.5rem 1.5rem;
}

.theme-box {
  padding-top: 1rem;
  border-top: 1px solid var(--color-border);
}

.theme-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 0.75rem;
}
</style>
