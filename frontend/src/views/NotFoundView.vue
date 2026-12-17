<template>
  <main id="main-content">
    <section class="card not-found-card">
      <span class="pill">Fehler 404</span>
      <h1>404 – Seite nicht gefunden</h1>
      <p class="page-subtitle">
        Die angeforderte Unterseite existiert nicht oder wurde verschoben.
      </p>
      <div class="actions">
        <RouterLink to="/" class="btn btn-primary">Zur Startseite</RouterLink>
        <RouterLink to="/students" class="btn">Zur Schülerliste</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.not-found-card {
  max-width: 34rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.9rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
</style>
