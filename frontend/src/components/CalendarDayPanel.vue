<script setup>
import { reactive, ref, watch } from 'vue'
import { CALENDAR_ENTRY_TYPES } from '../api/students'
import { getCalendarTypeClass, isValidIsoDate } from '../utils/calendar'
import { formatDateDe } from '../utils/format'

const props = defineProps({
  /** Aktuell ausgewählter Kalendertag im Format `YYYY-MM-DD`. */
  selectedDate: {
    type: String,
    required: true,
  },
  /** Einträge des aktuell ausgewählten Kalendertags. */
  entries: {
    type: Array,
    required: true,
  },
  /** Sortierte Schülerliste für das Erfassungsformular. */
  students: {
    type: Array,
    required: true,
  },
  /** Gibt an, ob gerade ein Eintrag gespeichert wird. */
  saving: {
    type: Boolean,
    default: false,
  },
  /** Optionale API-Fehlermeldung vom Eltern-Component. */
  submitError: {
    type: String,
    default: '',
  },
  /** Zähler, der nach erfolgreichem Speichern das Formular zurücksetzt. */
  resetCount: {
    type: Number,
    default: 0,
  },
  /** Optional vorausgewählte Schüler-ID (z. B. aus dem aktiven Schülerfilter). */
  preferredStudentId: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['submit'])

const form = reactive({
  studentId: props.students.length > 0 ? String(props.students[0].id) : '',
  type: CALENDAR_ENTRY_TYPES[0],
  date: props.selectedDate,
  note: '',
})
const validationError = ref('')

watch(
  () => props.selectedDate,
  (nextDate) => {
    form.date = nextDate
  },
)

watch(
  () => props.students,
  (list) => {
    if (!form.studentId && list.length > 0) {
      form.studentId = String(list[0].id)
    }
  },
  { immediate: true },
)

watch(
  () => props.preferredStudentId,
  (nextId) => {
    if (nextId && props.students.some((s) => String(s.id) === nextId)) {
      form.studentId = nextId
    }
  },
  { immediate: true },
)

watch(
  () => props.resetCount,
  () => {
    form.note = ''
    validationError.value = ''
  },
)

/** Prüft die Eingaben und sendet einen neuen Kalendereintrag an die übergeordnete Komponente. */
function onSubmit() {
  validationError.value = ''
  if (!form.studentId) {
    validationError.value = 'Bitte einen Schüler auswählen.'
    return
  }
  if (!isValidIsoDate(form.date)) {
    validationError.value = 'Bitte ein gültiges Datum angeben.'
    return
  }
  const trimmedNote = form.note.trim()
  if (trimmedNote.length < 2) {
    validationError.value = 'Beschreibung muss mindestens 2 Zeichen lang sein.'
    return
  }

  emit('submit', {
    studentId: Number(form.studentId),
    type: form.type,
    date: form.date.trim(),
    note: trimmedNote,
  })
}
</script>

<template>
  <div class="calendar-sidebar">
    <div class="day-details">
      <h3 data-test="selected-date-heading">Einträge am {{ formatDateDe(selectedDate) }}</h3>

      <p v-if="!entries.length" class="empty-state day-empty">Keine Einträge für diesen Tag.</p>
      <ul v-else class="detail-list">
        <li v-for="entry in entries" :key="entry.id" class="detail-item" data-test="day-entry">
          <div class="detail-top">
            <span class="event-badge" :class="getCalendarTypeClass(entry.type)">
              {{ entry.type }}
            </span>
            <span class="pill">{{ entry.studentClass }}</span>
            <span v-if="entry.isStatusFallback" class="source-tag">Tagesstatus</span>
          </div>
          <div class="detail-student">
            <RouterLink :to="`/students/${entry.studentId}`">{{ entry.studentName }}</RouterLink>
          </div>
          <p class="detail-note">{{ entry.note }}</p>
        </li>
      </ul>
    </div>

    <form class="calendar-form" novalidate @submit.prevent="onSubmit">
      <h3>Neuer Kalendereintrag</h3>
      <p v-if="validationError || submitError" class="alert alert-error" role="alert">
        {{ validationError || submitError }}
      </p>

      <div class="field">
        <label for="cal-student">Schüler *</label>
        <select id="cal-student" v-model="form.studentId" required>
          <option value="" disabled>Bitte wählen …</option>
          <option v-for="s in students" :key="s.id" :value="String(s.id)">
            {{ s.name }} ({{ s.class }})
          </option>
        </select>
      </div>

      <div class="field">
        <label for="cal-type">Art *</label>
        <select id="cal-type" v-model="form.type" required>
          <option v-for="t in CALENDAR_ENTRY_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>

      <div class="field">
        <label for="cal-date">Datum *</label>
        <input id="cal-date" v-model="form.date" type="date" required />
      </div>

      <div class="field">
        <label for="cal-note">Beschreibung *</label>
        <input
          id="cal-note"
          v-model="form.note"
          type="text"
          minlength="2"
          placeholder="z. B. Attest liegt vor, Elterngespräch"
          required
        />
      </div>

      <button type="submit" class="btn btn-primary" :disabled="saving || !students.length">
        {{ saving ? 'Speichere …' : 'Eintrag speichern' }}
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

.calendar-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-border);
}
</style>
