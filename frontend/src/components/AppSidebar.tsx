/**
 * AppSidebar — Collapsible left icon-strip sidebar for HireShield.
 * Shows on desktop (≥1100px), collapses to icons only, expands on hover.
 * Renders quick-nav, live stat counters, and recent activity shortcut.
 */
import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import type { Tab } from './Dashboard'
import type { ScanStats, ScanRecord } from '../types'

type SidebarProps = {
  activeTab: Tab
  stats: ScanStats
  history: ScanRecord[]
  isPremium: boolean
  onNavigate: (tab: Tab) => void
}

type NavEntry = { id: Tab; icon: string; label: string; badge?: string }

const NAV: NavEntry[] = [
  { id: 'dashboard',  icon: '⌂', label: 'Home' },
  { id: 'scanner',    icon: '⟁', label: 'Scanner' },
  { id: 'resume',     icon: '◈', label: 'ATS Resume' },
  { id: 'history',    icon: '⊡', label: 'History' },
  { id: 'batch',      icon: '⊞', label: 'Batch' },
  { id: 'intel',      icon: '⊚', label: 'Domain Intel' },
]

export const AppSidebar = ({ activeTab, stats, history, isPremium, onNavigate }: SidebarProps) => {
  const [expanded, setExpanded] = useState(false)

  const recentScans = history.slice(0, 3)

  return (
    <motion.aside
      className="hs-left-sidebar"
      onHoverStart={() => setExpanded(true)}
      onHoverEnd={() => setExpanded(false)}
      animate={{ width: expanded ? 192 : 48 }}
      transition={{ type: 'spring', stiffness: 340, damping: 32 }}
    >
      {/* Quick-nav */}
      <nav className="hs-sidebar-nav" aria-label="Sidebar navigation">
        {NAV.map(item => {
          const isActive = activeTab === item.id
          return (
            <motion.button
              key={item.id}
              type="button"
              className={`hs-sidebar-btn ${isActive ? 'active' : ''}`}
              onClick={() => onNavigate(item.id)}
              title={item.label}
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.94 }}
            >
              <span className="hs-sidebar-icon" aria-hidden="true">{item.icon}</span>
              <AnimatePresence>
                {expanded && (
                  <motion.span
                    className="hs-sidebar-label"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -4 }}
                    transition={{ duration: 0.16 }}
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
              {isActive && (
                <motion.span
                  layoutId="sidebarActiveBar"
                  className="hs-sidebar-active-bar"
                  transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                />
              )}
            </motion.button>
          )
        })}
      </nav>

      {/* Divider */}
      <div className="hs-sidebar-divider" />

      {/* Live Stat Counters */}
      <div className="hs-sidebar-stats">
        {[
          { label: 'Total Scans', value: stats.total ?? 0 },
          { label: 'High Risk',   value: stats.risky ?? 0 },
          { label: 'Safe',        value: stats.safe  ?? 0 },
        ].map(s => (
          <div key={s.label} className="hs-sidebar-stat-row" title={s.label}>
            <motion.span
              className="hs-sidebar-stat-num"
              key={s.value}
              initial={{ opacity: 0.4, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
            >
              {s.value}
            </motion.span>
            <AnimatePresence>
              {expanded && (
                <motion.span
                  className="hs-sidebar-stat-label"
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                >
                  {s.label}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>

      {/* Recent scans quick-jump (expanded only) */}
      <AnimatePresence>
        {expanded && recentScans.length > 0 && (
          <motion.div
            className="hs-sidebar-recent"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <div className="hs-sidebar-recent-title">Recent</div>
            {recentScans.map(scan => {
              const label = (scan as any).job_title ||
                scan.input_text?.slice(0, 22) ||
                `Scan #${scan.scanId}`
              const verdict = scan.verdict || 'unknown'
              return (
                <button
                  key={scan.scanId}
                  type="button"
                  className={`hs-sidebar-recent-item verdict-${verdict}`}
                  onClick={() => onNavigate('history')}
                  title={label}
                >
                  <span className="hs-sidebar-recent-dot" />
                  <span className="hs-sidebar-recent-label">{label}</span>
                </button>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* PRO badge at bottom */}
      {isPremium && (
        <div className="hs-sidebar-bottom">
          <AnimatePresence>
            {expanded ? (
              <motion.span
                key="pro-full"
                className="hs-sidebar-pro-label"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                PRO Active
              </motion.span>
            ) : (
              <motion.span
                key="pro-dot"
                className="hs-sidebar-pro-dot"
                animate={{ opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 2.4, repeat: Infinity }}
              />
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.aside>
  )
}
