import React, { useState, useRef, useEffect } from 'react'
import { useTheme, ThemeSetting } from '../lib/theme'
import { IconSun, IconMoon, IconMonitor } from './Icons'

export const ThemeToggle: React.FC = () => {
  const { themeSetting, resolvedTheme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleOutsideClick)
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [open])

  const options: Array<{ id: ThemeSetting; label: string; icon: React.ReactNode }> = [
    { id: 'light', label: 'Light', icon: <IconSun size={14} /> },
    { id: 'dark', label: 'Dark', icon: <IconMoon size={14} /> },
    { id: 'system', label: 'System', icon: <IconMonitor size={14} /> }
  ]

  return (
    <div className="theme-toggle-container" ref={menuRef} style={{ position: 'relative' }}>
      <button
        type="button"
        className="theme-toggle-btn"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Toggle theme (current: ${themeSetting})`}
        title={`Theme: ${themeSetting.charAt(0).toUpperCase() + themeSetting.slice(1)}`}
      >
        {resolvedTheme === 'light' ? (
          <IconSun size={15} />
        ) : (
          <IconMoon size={15} />
        )}
      </button>

      {open && (
        <div className="theme-dropdown-menu" role="menu">
          {options.map((opt) => {
            const isSelected = themeSetting === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                className={`theme-dropdown-item ${isSelected ? 'active' : ''}`}
                role="menuitem"
                onClick={() => {
                  setTheme(opt.id)
                  setOpen(false)
                }}
              >
                <span className="theme-dropdown-icon">{opt.icon}</span>
                <span className="theme-dropdown-label">{opt.label}</span>
                {isSelected && <span className="theme-dropdown-check">✓</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
