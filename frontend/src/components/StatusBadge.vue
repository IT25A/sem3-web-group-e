<script setup>
import { computed } from 'vue'

const props = defineProps({
  /** Anwesenheitswert (`anwesend`, `krank`, `entschuldigt`, `unentschuldigt`). */
  status: {
    type: String,
    required: true,
  },
})

const variantClass = computed(() => {
  switch (props.status) {
    case 'anwesend':
      return 'status-present'
    case 'krank':
      return 'status-sick'
    case 'entschuldigt':
      return 'status-excused'
    case 'unentschuldigt':
      return 'status-unexcused'
    default:
      return 'status-neutral'
  }
})
</script>

<template>
  <span class="status-badge" :class="variantClass">
    <span class="status-dot" aria-hidden="true"></span>
    <span>{{ status }}</span>
  </span>
</template>

<style scoped>
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.16rem 0.58rem;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 600;
  white-space: nowrap;
}

.status-dot {
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 50%;
  background: currentColor;
}

.status-present {
  background: var(--status-present-bg);
  color: var(--status-present-fg);
}

.status-sick {
  background: var(--status-sick-bg);
  color: var(--status-sick-fg);
}

.status-excused {
  background: var(--status-excused-bg);
  color: var(--status-excused-fg);
}

.status-unexcused {
  background: var(--status-unexcused-bg);
  color: var(--status-unexcused-fg);
}

.status-neutral {
  background: var(--color-surface-muted);
  color: var(--color-text);
}
</style>
