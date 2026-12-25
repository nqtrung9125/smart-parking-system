import { useEffect, useState } from 'react'

const STORAGE_KEY = 'color-scheme'
const THEME_EVENT = 'smartparking:color-scheme'

function readMeta() {
  return document.querySelector('meta[name="color-scheme"]')
}

export function getStoredTheme() {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

export function getSystemTheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function getEffectiveTheme() {
  return getStoredTheme() ?? getSystemTheme()
}

export function applyTheme(pref) {
  const meta = readMeta()
  if (meta) meta.content = pref === 'light' || pref === 'dark' ? pref : 'light dark'
}

export function setThemePreference(pref) {
  const normalized = pref === 'light' || pref === 'dark' ? pref : null
  try {
    if (normalized) localStorage.setItem(STORAGE_KEY, normalized)
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* Storage may be blocked; still apply theme for this tab. */
  }
  applyTheme(normalized)
  window.dispatchEvent(new CustomEvent(THEME_EVENT))
}

export function toggleTheme() {
  const target = getEffectiveTheme() === 'dark' ? 'light' : 'dark'
  if (target === getSystemTheme()) setThemePreference(null)
  else setThemePreference(target)
}

export function useTheme() {
  const [state, setState] = useState(() => ({
    preference: getStoredTheme(),
    system: getSystemTheme(),
  }))

  useEffect(() => {
    const sync = () => setState({
      preference: getStoredTheme(),
      system: getSystemTheme(),
    })
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onStorage = (event) => {
      if (event.key === STORAGE_KEY || event.key === null) {
        applyTheme(getStoredTheme())
        sync()
      }
    }
    media.addEventListener('change', sync)
    window.addEventListener('storage', onStorage)
    window.addEventListener(THEME_EVENT, sync)
    return () => {
      media.removeEventListener('change', sync)
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(THEME_EVENT, sync)
    }
  }, [])

  const effective = state.preference ?? state.system
  return {
    preference: state.preference,
    system: state.system,
    effective,
    toggle: toggleTheme,
    setPreference: setThemePreference,
  }
}
