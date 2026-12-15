<script setup>
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <header>
    <nav>
      <RouterLink to="/">Start</RouterLink>
      <RouterLink to="/students">Schüler</RouterLink>
      <RouterLink to="/saved">Gespeichert</RouterLink>
      <RouterLink to="/stats">Statistik</RouterLink>
      <RouterLink to="/about">Info</RouterLink>
      <RouterLink to="/login">Login</RouterLink>
    </nav>
  </header>
  <RouterView />
</template>

<style scoped>
nav {
  display: flex;
  gap: 1rem;
  padding: 1rem;
}
</style>
