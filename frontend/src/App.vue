<script setup>
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <header>
    <nav aria-label="Hauptnavigation">
      <RouterLink to="/">Start</RouterLink>
      <RouterLink to="/students">Schüler</RouterLink>
      <RouterLink to="/saved">Gespeichert</RouterLink>
      <RouterLink to="/stats">Statistik</RouterLink>
      <RouterLink to="/profile">Profil</RouterLink>
      <RouterLink to="/login">Login</RouterLink>
      <RouterLink to="/register">Registrieren</RouterLink>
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
  gap: 1rem;
  padding: 1rem;
}
footer {
  margin-top: 2rem;
  border-top: 1px solid #8884;
  font-size: 0.9rem;
}
</style>
