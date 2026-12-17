import { beforeEach, describe, it, expect, vi } from 'vitest'
import { currentTheme, initTheme, setTheme, THEME_KEY, toggleTheme } from '../theme'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  currentTheme.value = 'light'
  vi.restoreAllMocks()
})

describe('theme store', () => {
  it('speichert Theme im LocalStorage und setzt data-theme', () => {
    expect(setTheme('dark')).toBe('dark')
    expect(currentTheme.value).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')

    expect(toggleTheme()).toBe('light')
    expect(currentTheme.value).toBe('light')
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('lädt gespeichertes Theme beim Initialisieren', () => {
    localStorage.setItem(THEME_KEY, 'dark')
    expect(initTheme()).toBe('dark')
    expect(currentTheme.value).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('nutzt System-Präferenz, wenn kein Theme gespeichert ist', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: true,
      }),
    )
    expect(initTheme()).toBe('dark')
    expect(currentTheme.value).toBe('dark')
  })
})
