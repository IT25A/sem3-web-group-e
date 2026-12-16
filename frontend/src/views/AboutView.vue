<script setup>
import { onMounted, ref } from 'vue'
import { listStudents } from '../api/students'

/** Zustand der API-Verbindung: 'prüfe' | 'online' | 'offline'. */
const apiStatus = ref('prüfe')

/** Prüft die Erreichbarkeit der API mit einer minimalen Listenabfrage. */
async function checkApi() {
  try {
    await listStudents({ page: 1, limit: 1 })
    apiStatus.value = 'online'
  } catch {
    apiStatus.value = 'offline'
  }
}

onMounted(checkApi)
</script>

<template>
  <main>
    <h1>Info</h1>
    <p>
      SchulKompass ist eine Single-Page-Application zur Verwaltung von Schülern der Sekundarstufe I
      (Klassen 7 bis 10) und Schüler-Einträgen (Fehlzeiten, Noten, Bemerkungen). Sie entstand im
      Rahmen der Module Webprogrammierung und API-Entwicklung.
    </p>

    <h2>Funktionen</h2>
    <p>
      Schülerliste mit Suche, Filter und Pagination, Anlegen, Bearbeiten und Löschen von Schülern,
      Schüler-Einträge, lokale Notizen sowie Registrierung, Login und Profil mit Dark-Mode.
    </p>

    <h2>API-Status</h2>
    <p data-test="api-status" :class="apiStatus">{{ apiStatus }}</p>
  </main>
</template>

<style scoped>
.online {
  color: var(--color-success);
}
.offline {
  color: var(--color-error);
}
</style>
