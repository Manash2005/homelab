import { useSyncExternalStore } from 'react'

// index.html applies both saved values before first paint; keep the keys in step.
const THEME_KEY = 'hub-theme'
const ACCENT_KEY = 'hub-accent'

export type Theme = 'light' | 'dark' | 'system'

/** Cool colours only: "up" uses the accent, and a warm one would look like an alert. */
export const ACCENTS = [
  { id: '#1d7347', label: 'Green' },
  { id: '#0f766e', label: 'Teal' },
  { id: '#1f4fa8', label: 'Blue' },
  { id: '#6b3fa0', label: 'Violet' },
]

const systemDark = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

const getTheme = () => (localStorage.getItem(THEME_KEY) as Theme | null) ?? 'system'
const getAccent = () => localStorage.getItem(ACCENT_KEY) ?? ACCENTS[0].id
const isDark = () => (getTheme() === 'system' ? systemDark.matches : getTheme() === 'dark')

function apply() {
  document.documentElement.classList.toggle('dark', isDark())
  document.documentElement.style.setProperty('--brand', getAccent())
  listeners.forEach((listener) => listener())
}

systemDark.addEventListener('change', apply)

export function setTheme(theme: Theme) {
  if (theme === 'system') localStorage.removeItem(THEME_KEY)
  else localStorage.setItem(THEME_KEY, theme)
  apply()
}

export const toggleTheme = () => setTheme(isDark() ? 'light' : 'dark')

export function setAccent(accent: string) {
  localStorage.setItem(ACCENT_KEY, accent)
  apply()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useTheme = () => useSyncExternalStore(subscribe, getTheme)
export const useAccent = () => useSyncExternalStore(subscribe, getAccent)
