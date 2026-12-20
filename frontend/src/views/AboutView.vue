<script setup>
import { onMounted, ref } from 'vue'
import { USE_MOCK } from '../api/client'
import { getApiHealth } from '../api/health'

/** Zustand der API-Verbindung: 'prüfe' | 'online' | 'offline'. */
const apiStatus = ref('prüfe')

/** Prüft die Erreichbarkeit der API über den Health-Endpoint (GET /health). */
async function checkApi() {
  apiStatus.value = 'prüfe'
  try {
    const health = await getApiHealth()
    apiStatus.value = health?.status === 'ok' ? 'online' : 'offline'
  } catch {
    apiStatus.value = 'offline'
  }
}

onMounted(checkApi)
</script>

<template>
  <main id="main-content">
    <div class="page-header">
      <h1>Info</h1>
    </div>

    <section class="card info-card">
      <h2>Über SchulKompass</h2>
      <p>
        SchulKompass ist eine Single-Page-Application zur Verwaltung von Schülern der Sekundarstufe
        I (Klassen 7 bis 10) und Schüler-Einträgen (Fehlzeiten, Noten, Bemerkungen). Sie entstand im
        Rahmen des Moduls Webprogrammierung (WiSe 2026).
      </p>
    </section>

    <section class="card info-card">
      <h2>Funktionen &amp; Architektur</h2>
      <ul class="feature-list">
        <li>Schülerliste mit Suche, 3 kombinierbaren Filtern und serverseitiger Pagination</li>
        <li>Vollständiges Schüler-CRUD inkl. Schüler-Einträgen (Fehlzeit, Note, Bemerkung)</li>
        <li>Lokale Lehrer-Notizen (CRUD) und Theme-Persistenz im <code>localStorage</code></li>
        <li>Registrierung, Login, geschützte Routen und responsives Dark-/Light-Design</li>
        <li>
          Klassen, Klassenbuch mit Anwesenheit pro Stunde und ein Kalender für Fehltage und Termine
        </li>
        <li>Elternsprechtage und Klassentermine; Schüler sehen nur ihre eigenen Einträge</li>
        <li>Klassenanalyse (Mittelwert, Streuung, Balance-Score) über WebAssembly</li>
      </ul>
    </section>

    <section class="card info-card">
      <div class="status-head">
        <div>
          <h2>API-Status</h2>
          <p class="page-subtitle">
            Betriebsmodus: <code>{{ USE_MOCK ? 'Mock-Modus (lokal)' : 'Live Web-API' }}</code>
          </p>
        </div>
        <button type="button" class="btn btn-sm" @click="checkApi">Erneut prüfen</button>
      </div>
      <p class="status-line" role="status">
        Verbindung:
        <strong data-test="api-status" class="status-text" :class="apiStatus">
          {{ apiStatus }}
        </strong>
      </p>
    </section>
  </main>
</template>

<style scoped>
.info-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.feature-list {
  padding-left: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.status-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
}

.status-line {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.online {
  color: var(--color-success);
}

.offline {
  color: var(--color-error);
}
</style>
