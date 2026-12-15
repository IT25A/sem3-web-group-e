<script setup>
import { useRoute } from 'vue-router'

const route = useRoute()
</script>

<template>
  <main>
    <h1>{{ route.meta.title }}</h1>
    <p>
      Platzhalter für <code>{{ route.path }}</code> – Inhalt folgt, sobald das Thema feststeht.
    </p>
  </main>
</template>
