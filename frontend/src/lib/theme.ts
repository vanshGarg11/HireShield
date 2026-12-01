import { useState, useEffect, useCallback } from 'react'

export type ThemeSetting = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export function getSystemTheme(): ResolvedTheme {
  if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

export function getSavedThemeSetting(): ThemeSetting {
  if (typeof window === 'undefined') return 'system'
  try {
    const saved = localStorage.getItem('hireshield-theme')
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved
    }
  } catch {}
  return 'system'
}

export function applyTheme(setting: ThemeSetting, animate = true) {
  if (typeof document === 'undefined') return
  const resolved: ResolvedTheme = setting === 'system' ? getSystemTheme() : setting

  const root = document.documentElement

  if (animate) {
    root.classList.add('theme-transition')
    setTimeout(() => {
      root.classList.remove('theme-transition')
    }, 220)
  }

  root.setAttribute('data-theme', resolved)
  root.setAttribute('data-theme-setting', setting)
  root.style.colorScheme = resolved

  try {
    localStorage.setItem('hireshield-theme', setting)
  } catch {}
}

export function useTheme() {
  const [themeSetting, setThemeSetting] = useState<ThemeSetting>(getSavedThemeSetting)
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => {
    const s = getSavedThemeSetting()
    return s === 'system' ? getSystemTheme() : s
  })

  const setTheme = useCallback((newSetting: ThemeSetting) => {
    setThemeSetting(newSetting)
    const resolved = newSetting === 'system' ? getSystemTheme() : newSetting
    setResolvedTheme(resolved)
    applyTheme(newSetting, true)
  }, [])

  // Listen for system preference changes when set to 'system'
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia('(prefers-color-scheme: dark)')

    const handleChange = () => {
      if (getSavedThemeSetting() === 'system') {
        const nextResolved = media.matches ? 'dark' : 'light'
        setResolvedTheme(nextResolved)
        document.documentElement.setAttribute('data-theme', nextResolved)
        document.documentElement.style.colorScheme = nextResolved
      }
    }

    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  return { themeSetting, resolvedTheme, setTheme }
}
