import { beforeEach, describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import AppToast from '../AppToast.vue'
import LoadingSpinner from '../LoadingSpinner.vue'
import StatusBadge from '../StatusBadge.vue'
import { clearToasts, showToast } from '../../stores/toast'

beforeEach(() => {
  clearToasts()
})

describe('UI-Komponenten', () => {
  it('AppToast zeigt Status-/Fehler-Rollen an und schließt Meldungen per Klick', async () => {
    const wrapper = mount(AppToast)
    expect(wrapper.find('[role="region"]').attributes('aria-label')).toBe('Benachrichtigungen')

    showToast('Gespeichert', 'success', 0)
    showToast('Fehlgeschlagen', 'error', 0)
    await wrapper.vm.$nextTick()

    const items = wrapper.findAll('.toast')
    expect(items).toHaveLength(2)
    expect(items[0].attributes('role')).toBe('status')
    expect(items[1].attributes('role')).toBe('alert')

    await items[0].find('.toast-close').trigger('click')
    expect(wrapper.findAll('.toast')).toHaveLength(1)
    expect(wrapper.text()).toContain('Fehlgeschlagen')
  })

  it('StatusBadge wählt für alle Anwesenheitswerte und Unbekannt die passende Klasse', () => {
    const cases = [
      ['anwesend', 'status-present'],
      ['krank', 'status-sick'],
      ['entschuldigt', 'status-excused'],
      ['unentschuldigt', 'status-unexcused'],
      ['sonstig', 'status-neutral'],
    ]
    for (const [status, expectedClass] of cases) {
      const wrapper = mount(StatusBadge, { props: { status } })
      expect(wrapper.find('.status-badge').classes()).toContain(expectedClass)
      expect(wrapper.text()).toContain(status)
    }
  })

  it('LoadingSpinner zeigt Standard- und benutzerdefiniertes Label an', () => {
    const defaultWrapper = mount(LoadingSpinner)
    expect(defaultWrapper.find('[role="status"]').text()).toBe('Lade …')

    const customWrapper = mount(LoadingSpinner, { props: { label: 'Lade Schüler …' } })
    expect(customWrapper.text()).toBe('Lade Schüler …')
  })
})
