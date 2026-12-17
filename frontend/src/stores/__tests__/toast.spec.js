import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { clearToasts, dismissToast, showToast, toasts } from '../toast'

beforeEach(() => {
  clearToasts()
  vi.useFakeTimers()
})

afterEach(() => {
  clearToasts()
  vi.useRealTimers()
})

describe('toast store', () => {
  it('zeigt Toasts an, schließt sie manuell und blendet sie automatisch aus', () => {
    const id1 = showToast('Gespeichert', 'success', 1000)
    const id2 = showToast('Hinweis', 'info', 0)

    expect(toasts.value).toHaveLength(2)

    vi.advanceTimersByTime(1000)
    expect(toasts.value.map((t) => t.id)).toEqual([id2])
    expect(id1).not.toBe(id2)

    dismissToast(id2)
    expect(toasts.value).toEqual([])
  })
})
