<script setup>
import { onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import AppToast from './components/AppToast.vue'
import { clearSession, isAuthenticated } from './stores/auth'
import { currentTheme, initTheme, toggleTheme } from './stores/theme'
import { showToast } from './stores/toast'

const route = useRoute()
const router = useRouter()
const menuOpen = ref(false)

/** Springt per Tastatur direkt zum Hauptinhalt (Skip-Link). */
function skipToMain() {
  const main = document.querySelector('main')
  if (!main) return
  main.setAttribute('tabindex', '-1')
  main.focus()
}

/** Schaltet das mobile Navigationsmenü um. */
function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

/** Wechselt das globale Farbschema zwischen Hell und Dunkel. */
function onToggleTheme() {
  const next = toggleTheme()
  showToast(next === 'dark' ? 'Dunkelmodus aktiviert.' : 'Hellmodus aktiviert.', 'info', 2200)
}

/** Meldet den Benutzer über die Navigation ab und leitet zum Login weiter. */
async function onLogout() {
  clearSession()
  menuOpen.value = false
  showToast('Erfolgreich abgemeldet.', 'info')
  await router.push('/login')
}

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false
  },
)

onMounted(() => {
  initTheme()
})
</script>

<template>
  <a href="#main-content" class="skip-link" @click.prevent="skipToMain">Zum Inhalt springen</a>

  <header class="app-header" @keydown.escape="menuOpen = false">
    <div class="header-inner">
      <div class="brand-row">
        <RouterLink to="/" class="brand">
          <svg
            class="brand-icon"
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <polygon points="15.5,8.5 13.2,13.2 8.5,15.5 10.8,10.8" fill="currentColor" />
          </svg>
          <span>SchulKompass</span>
        </RouterLink>

        <button
          type="button"
          class="menu-toggle"
          :aria-expanded="menuOpen"
          aria-controls="main-nav"
          aria-label="Menü umschalten"
          @click="toggleMenu"
        >
          {{ menuOpen ? 'Schließen' : 'Menü' }}
        </button>
      </div>

      <nav id="main-nav" class="main-nav" :class="{ open: menuOpen }" aria-label="Hauptnavigation">
        <div class="nav-links">
          <RouterLink to="/">Start</RouterLink>
          <RouterLink to="/students">Schüler</RouterLink>
          <RouterLink to="/classes">Klassen</RouterLink>
          <RouterLink v-if="isAuthenticated" to="/classbook">Klassenbuch</RouterLink>
          <RouterLink v-if="isAuthenticated" to="/calendar">Kalender</RouterLink>
          <RouterLink to="/saved">Gespeichert</RouterLink>
          <RouterLink to="/stats">Statistik</RouterLink>
        </div>

        <div class="nav-actions">
          <button
            type="button"
            class="btn btn-sm theme-toggle"
            :aria-label="
              currentTheme === 'dark' ? 'Zum hellen Modus wechseln' : 'Zum dunklen Modus wechseln'
            "
            @click="onToggleTheme"
          >
            {{ currentTheme === 'dark' ? 'Hellmodus' : 'Dunkelmodus' }}
          </button>

          <template v-if="isAuthenticated">
            <RouterLink to="/profile">Profil</RouterLink>
            <button type="button" class="btn btn-sm nav-logout" @click="onLogout">Logout</button>
          </template>
          <template v-else>
            <RouterLink to="/login">Login</RouterLink>
            <RouterLink to="/register">Registrieren</RouterLink>
          </template>
        </div>
      </nav>
    </div>
  </header>

  <div class="app-main-wrap">
    <RouterView v-slot="{ Component }">
      <Transition name="page" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>
  </div>

  <footer class="app-footer">
    <div class="footer-inner">
      <span>SchulKompass · Sekundarstufe I</span>
      <nav class="footer-links" aria-label="Fußzeilennavigation">
        <RouterLink to="/about">Info</RouterLink>
        <RouterLink to="/imprint">Impressum</RouterLink>
      </nav>
    </div>
  </footer>

  <AppToast />
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  box-shadow: var(--shadow-sm);
}

.header-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0.7rem 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.brand-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 700;
  font-size: 1.08rem;
  color: var(--color-heading);
  text-decoration: none;
  padding: 0.2rem 0.35rem;
}

.brand-icon {
  color: var(--color-accent);
  flex-shrink: 0;
}

.menu-toggle {
  display: none;
  padding: 0.35rem 0.7rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border-strong);
  background: var(--color-surface-muted);
  color: var(--color-heading);
  font-weight: 600;
}

.main-nav {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.25rem;
}

.nav-links,
.nav-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.nav-links a,
.nav-actions a {
  padding: 0.28rem 0.5rem;
}

.nav-links a[aria-current='page'],
.nav-actions a[aria-current='page'] {
  background: var(--color-accent-soft);
  color: var(--color-accent);
}

.app-footer {
  border-top: 1px solid var(--color-border);
  background: var(--color-surface);
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.footer-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0.95rem 1.5rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.footer-links {
  display: flex;
  gap: 1rem;
}

@media (max-width: 820px) {
  .header-inner {
    flex-direction: column;
    align-items: stretch;
    padding: 0.75rem 1rem;
  }

  .menu-toggle {
    display: inline-flex;
    align-items: center;
  }

  .main-nav {
    display: none;
    flex-direction: column;
    align-items: stretch;
    padding-top: 0.6rem;
    border-top: 1px solid var(--color-border);
  }

  .main-nav.open {
    display: flex;
  }

  .nav-links,
  .nav-actions {
    flex-direction: column;
    align-items: flex-start;
  }

  .footer-inner {
    padding: 0.9rem 1rem;
  }
}
</style>
