<script setup>
import { isAuthenticated } from '../stores/auth'
import AbsenceCalendar from '../components/AbsenceCalendar.vue'
</script>

<template>
  <main id="main-content">
    <div class="page-header">
      <div>
        <h1>SchulKompass</h1>
        <p class="page-subtitle">
          Klassenbuch und Schülerverwaltung für die Sekundarstufe I (Klassen 7 bis 10).
        </p>
      </div>
    </div>

    <AbsenceCalendar v-if="isAuthenticated" />

    <section v-else class="card guest-card" aria-labelledby="guest-heading">
      <h2 id="guest-heading">Bitte anmelden</h2>
      <p>
        Klassen, Schüler, Klassenbuch sowie Fehltage, Elternsprechtage und Klassentermine sind nur
        für angemeldete Lehrkräfte sichtbar.
      </p>
      <div class="guest-actions">
        <RouterLink to="/login" class="btn btn-primary">Anmelden</RouterLink>
        <RouterLink to="/register" class="btn">Registrieren</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.guest-card {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  max-width: 40rem;
}

.guest-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}
</style>
