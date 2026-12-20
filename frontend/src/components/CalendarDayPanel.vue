<script setup>
import { reactive, ref, watch } from 'vue'
import { listClassStudents } from '../api/classes'
import { CATEGORY_LABELS, categoryClass } from '../utils/calendar'
import { formatDateDe } from '../utils/format'

const props = defineProps({
  /** Aktuell ausgewählter Kalendertag im Format `YYYY-MM-DD`. */
  selectedDate: { type: String, required: true },
  /** Einträge des ausgewählten Tages (mit `category`). */
  entries: { type: Array, required: true },
  /** Klassen für das Terminformular. */
  classes: { type: Array, default: () => [] },
  /** Optional vorausgewählte Klassen-ID (z. B. aus dem Klassenfilter). */
  preferredClassId: { type: [String, Number], default: '' },
  /** Gibt an, ob gerade ein Termin gespeichert wird. */
  saving: { type: Boolean, default: false },
  /** Fehlermeldung des Servers vom Eltern-Component. */
  submitError: { type: String, default: '' },
  /** Zähler, der nach erfolgreichem Speichern das Formular zurücksetzt. */
  resetCount: { type: Number, default: 0 },
})

const emit = defineEmits(['submit', 'delete'])

const form = reactive({
  classId: '',
  studentId: '',
  date: props.selectedDate,
  startTime: '',
  endTime: '',
  title: '',
  note: '',
})
const formStudents = ref([])
const validationError = ref('')
let studentsSeq = 0

watch(
  () => props.selectedDate,
  (date) => {
    form.date = date
  },
)

watch(
  [() => props.classes, () => props.preferredClassId],
  ([list, preferred]) => {
    if (preferred && list.some((c) => String(c.id) === String(preferred))) {
      form.classId = Number(preferred)
    } else if (!form.classId && list.length) {
      form.classId = list[0].id
    }
  },
  { immediate: true },
)

watch(
  () => form.classId,
  async (classId) => {
    const seq = ++studentsSeq
    form.studentId = ''
    try {
      const items = classId ? (await listClassStudents(classId, { limit: 100 })).items : []
      if (seq === studentsSeq) formStudents.value = items
    } catch {
      if (seq === studentsSeq) formStudents.value = []
    }
  },
  { immediate: true },
)

watch(
  () => props.resetCount,
  () => {
    Object.assign(form, { studentId: '', startTime: '', endTime: '', title: '', note: '' })
    validationError.value = ''
  },
)

/** Prüft das Formular und sendet einen neuen Termin an die übergeordnete Komponente. */
function onSubmit() {
  validationError.value = ''
  if (!form.classId) validationError.value = 'Bitte eine Klasse auswählen.'
  else if (form.title.trim().length < 2) {
    validationError.value = 'Titel muss mindestens 2 Zeichen lang sein.'
  } else if (!form.date) validationError.value = 'Bitte ein Datum angeben.'
  else if (form.endTime && !form.startTime) {
    validationError.value = 'Bitte bei angegebenem Ende auch einen Beginn angeben.'
  } else if (form.startTime && form.endTime && form.endTime < form.startTime) {
    validationError.value = 'Endzeit darf nicht vor der Startzeit liegen.'
  }
  if (validationError.value) return

  emit('submit', {
    classId: Number(form.classId),
    studentId: form.studentId ? Number(form.studentId) : null,
    date: form.date,
    startTime: form.startTime,
    endTime: form.endTime,
    title: form.title.trim(),
    note: form.note.trim(),
  })
}

/**
 * Formatiert die Uhrzeit eines Eintrags.
 * @param {{startTime: string, endTime: string}} entry Kalendereintrag
 * @returns {string} z. B. `16:00–16:20 Uhr`, `ab 08:00 Uhr` oder leer
 */
function timeLabel(entry) {
  if (entry.startTime && entry.endTime) return `${entry.startTime}–${entry.endTime} Uhr`
  return entry.startTime ? `ab ${entry.startTime} Uhr` : ''
}
</script>

<template>
  <div class="calendar-sidebar">
    <div class="day-details" aria-live="polite">
      <h3 data-test="selected-date-heading">Einträge am {{ formatDateDe(selectedDate) }}</h3>

      <p v-if="!entries.length" class="empty-state day-empty" data-test="day-empty">
        Keine Einträge für diesen Tag.
      </p>
      <ul v-else class="detail-list">
        <li v-for="entry in entries" :key="entry.id" class="detail-item" data-test="day-entry">
          <div class="detail-top">
            <span class="event-badge" :class="categoryClass(entry.category)">
              {{ CATEGORY_LABELS[entry.category] }}
            </span>
            <span class="pill">{{ entry.className }}</span>
            <span v-if="timeLabel(entry)" class="source-tag">{{ timeLabel(entry) }}</span>
          </div>
          <div class="detail-student">
            <RouterLink v-if="entry.studentId" :to="`/students/${entry.studentId}`">
              {{ entry.studentName }}
            </RouterLink>
            <template v-else>Ganze Klasse</template>
          </div>
          <p class="detail-note">{{ entry.title }}</p>
          <p v-if="entry.note" class="detail-note muted">{{ entry.note }}</p>
          <button
            v-if="entry.appointmentId"
            type="button"
            class="btn btn-sm btn-danger"
            data-test="delete-entry"
            @click="emit('delete', entry)"
          >
            Löschen
          </button>
        </li>
      </ul>
    </div>

    <form class="calendar-form" novalidate @submit.prevent="onSubmit">
      <h3>Neuer Termin</h3>
      <p v-if="validationError || submitError" class="alert alert-error" role="alert">
        {{ validationError || submitError }}
      </p>

      <div class="field">
        <label for="cal-class">Klasse *</label>
        <select id="cal-class" v-model="form.classId" required>
          <option v-for="c in classes" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>

      <div class="field">
        <label for="cal-student">Schüler (leer = ganze Klasse)</label>
        <select id="cal-student" v-model="form.studentId">
          <option value="">Ganze Klasse (Klassentermin)</option>
          <option v-for="s in formStudents" :key="s.id" :value="s.id">
            {{ s.name }} (Elternsprechtag)
          </option>
        </select>
      </div>

      <div class="field">
        <label for="cal-date">Datum *</label>
        <input id="cal-date" v-model="form.date" type="date" required />
      </div>

      <div class="time-row">
        <div class="field">
          <label for="cal-start">Beginn</label>
          <input id="cal-start" v-model="form.startTime" type="time" />
        </div>
        <div class="field">
          <label for="cal-end">Ende</label>
          <input id="cal-end" v-model="form.endTime" type="time" />
        </div>
      </div>

      <div class="field">
        <label for="cal-title">Titel *</label>
        <input
          id="cal-title"
          v-model="form.title"
          type="text"
          placeholder="z. B. Elternsprechtag, Klassenarbeit"
          required
        />
      </div>

      <div class="field">
        <label for="cal-note">Notiz</label>
        <input id="cal-note" v-model="form.note" type="text" />
      </div>

      <button type="submit" class="btn btn-primary" :disabled="saving || !classes.length">
        {{ saving ? 'Speichere …' : 'Termin speichern' }}
      </button>
    </form>
  </div>
</template>

<style scoped>
.calendar-sidebar {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  padding: 1rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-surface-muted);
}

.day-details h3,
.calendar-form h3 {
  margin-bottom: 0.65rem;
}

.day-empty {
  padding: 0.9rem;
  font-size: 0.9rem;
}

.detail-list {
  list-style: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.detail-item {
  padding: 0.65rem 0.8rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}

.detail-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  margin-bottom: 0.25rem;
}

.event-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.14rem 0.5rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
}

.type-sick {
  background: var(--status-sick-bg);
  color: var(--status-sick-fg);
}

.type-absence {
  background: var(--status-excused-bg);
  color: var(--status-excused-fg);
}

.type-appointment {
  background: var(--cal-appointment-bg);
  color: var(--cal-appointment-fg);
}

.type-meeting {
  background: var(--cal-meeting-bg);
  color: var(--cal-meeting-fg);
}

.source-tag {
  font-size: 0.76rem;
  color: var(--color-text-muted);
  font-style: italic;
}

.detail-student {
  font-weight: 600;
  margin-bottom: 0.15rem;
}

.detail-note {
  font-size: 0.9rem;
}

.detail-note.muted {
  color: var(--color-text-muted);
}

.detail-item .btn {
  margin-top: 0.4rem;
}

.calendar-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-border);
}

.time-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}
</style>
