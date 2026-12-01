import { useState, useEffect, lazy, Suspense } from 'react'
import type { ScanFormState, ScanRecord, ScanStats, UserProfile } from '../types'
import { HistoryPanel } from './HistoryPanel'
import { ResultPanel } from './ResultPanel'
import { ScanForm } from './ScanForm'
import { IntelPanel } from './IntelPanel'
import { ProfilePage } from './ProfilePage'
import { BatchScanner } from './BatchScanner'
const ResumeSuite = lazy(() => import('./ResumeSuite').then((m) => ({ default: m.ResumeSuite })))
import { DashboardHome } from './DashboardHome'
import { PricingPage } from './PricingPage'
import { ResumeUpgradeModal } from './ResumeUpgradeModal'
import { AiChatbot } from './AiChatbot'
import { BrandLogo } from './BrandLogo'
import { ThemeToggle } from './ThemeToggle'
import { ScannerSidePanel } from './ScannerSidePanel'
import { PageHeader } from './ui/PageHeader'
import { IconLogOut } from './Icons'
import { PageContainer } from './ui/PageContainer'
import { getPremiumStatus, type PaymentReceipt } from '../lib/api'
import { motion, AnimatePresence } from 'motion/react'
import { AppSidebar } from './AppSidebar'

export type Tab = 'dashboard' | 'scanner' | 'resume' | 'history' | 'batch' | 'intel' | 'pricing' | 'profile'

type DashboardProps = {
  currentScan: ScanRecord | null
  user: UserProfile | null
  token: string
  form: ScanFormState
  history: ScanRecord[]
  historyLoading: boolean
  loading: boolean
  scanError: string
  stats: ScanStats
  onFormChange: React.Dispatch<React.SetStateAction<ScanFormState>>
  onLogout: () => void
  onSelectScan: (scan: ScanRecord) => void
  onDeleteScan: (scanId: number | string) => void
  onUpdateScanStatus?: (
    scanId: number | string,
    status: 'none' | 'safe_to_apply' | 'applied' | 'reported_scam' | 'avoided'
  ) => void
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onUserUpdate?: (updatedUser: UserProfile) => void
}

export const Dashboard = ({
  currentScan,
  user,
  token,
  form,
  history,
  historyLoading,
  loading,
  scanError,
  stats,
  onFormChange,
  onLogout,
  onSelectScan,
  onDeleteScan,
  onUpdateScanStatus,
  onSubmit,
  onUserUpdate
}: DashboardProps) => {
  const [activeTab, setActiveTab] = useState<Tab>(() =>
    typeof window !== 'undefined' && window.location.pathname === '/pricing' ? 'pricing' : 'dashboard'
  )
  const [, setTabHistory] = useState<Tab[]>(['dashboard'])
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(user)
  const [isPremium, setIsPremium] = useState(false)
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null)
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false)
  const [bannerDismissed, setBannerDismissed] = useState(false)
  const [hoveredTab, setHoveredTab] = useState<Tab | null>(null)
  const [replyDraft, setReplyDraft] = useState('')
  const [replyCopied, setReplyCopied] = useState(false)

  useEffect(() => {
    setReplyDraft(currentScan?.ai_analysis?.recruiter_reply || '')
    setReplyCopied(false)
  }, [currentScan?.scanId, currentScan?.ai_analysis?.recruiter_reply])

  useEffect(() => { setCurrentUser(user) }, [user])

  const refreshPremium = () => {
    if (!token) return
    getPremiumStatus(token)
      .then((res) => {
        setIsPremium(Boolean(res.isPremium))
        setReceipt(res.receipt ?? null)
      })
      .catch(() => {})
  }

  useEffect(() => {
    refreshPremium()
  }, [token])

  const initials = (currentUser?.fullName || currentUser?.full_name || currentUser?.email || 'U')[0].toUpperCase()
  const displayName = currentUser?.fullName || currentUser?.full_name || (currentUser?.email ? currentUser.email.split('@')[0] : 'User')

  const navItems: Array<{ id: Tab; label: string }> = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'scanner', label: 'Scanner' },
    { id: 'resume',  label: 'ATS Resume' },
    { id: 'history', label: 'History' },
    { id: 'batch',   label: 'Batch' },
    { id: 'intel',   label: 'Domain Intel' },
  ]

  const handleSelectTab = (tab: Tab) => {
    if (tab !== activeTab) {
      setTabHistory(prev => [...prev, tab])
      setActiveTab(tab)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBackFromResume = () => {
    setTabHistory(prev => {
      if (prev.length > 1) {
        const next = prev.slice(0, -1)
        setActiveTab(next[next.length - 1])
        return next
      }
      setActiveTab('scanner')
      return ['scanner']
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleScanItemSelect = (scan: ScanRecord) => {
    onSelectScan(scan)

    const text = scan.input_text || ''
    let title = (scan as any).job_title || ''
    let company = (scan as any).company_name || ''

    if (!title) {
      const titleMatch = text.match(/(?:Job Title|Title|Position|Role):\s*([^\n\r]+)/i)
      if (titleMatch) title = titleMatch[1].trim()
    }
    if (!company) {
      const compMatch = text.match(/(?:Company Name|Company|Employer|Organization):\s*([^\n\r]+)/i)
      if (compMatch) company = compMatch[1].trim()
    }

    onFormChange(prev => ({
      ...prev,
      inputText: text,
      inputType: scan.input_type || 'text',
      jobTitle: title || prev.jobTitle || '',
      companyName: company || prev.companyName || '',
      hasCompanyLogo: (scan as any).has_company_logo ?? (scan as any).hasCompanyLogo ?? prev.hasCompanyLogo ?? 1,
      hasQuestions: (scan as any).has_questions ?? (scan as any).hasQuestions ?? prev.hasQuestions ?? 1,
      telecommuting: (scan as any).telecommuting ?? prev.telecommuting ?? 0,
      salaryRangePresent: (scan as any).salary_range_present ?? (scan as any).salaryRangePresent ?? prev.salaryRangePresent ?? 0
    }))

    handleSelectTab('scanner')
  }

  return (
    <div className="hs-app-layout">
      {/* ── Minimal Linear-style Topbar ── */}
      <motion.header
        className="hs-app-topbar"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <motion.div className="hs-topbar-left" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
          <BrandLogo onClick={() => handleSelectTab('scanner')} />
        </motion.div>

        {/* Center: Nav tabs — morphing bottom bar + letter-spacing pop on active */}
        <nav
          className="hs-nav-tabs"
          aria-label="Main application tabs"
          onMouseLeave={() => setHoveredTab(null)}
        >
          {navItems.map((item, i) => {
            const isActive = activeTab === item.id
            const isHovered = hoveredTab === item.id
            return (
              <motion.button
                key={item.id}
                type="button"
                className={`hs-nav-tab ${isActive ? 'active' : ''}`}
                onClick={() => handleSelectTab(item.id)}
                onMouseEnter={() => setHoveredTab(item.id)}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.055, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                style={{ position: 'relative' }}
              >
                {/* Hover glow dot above label */}
                <AnimatePresence>
                  {isHovered && !isActive && (
                    <motion.span
                      key="hov-dot"
                      initial={{ opacity: 0, scale: 0.4, y: 4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.4, y: 4 }}
                      transition={{ duration: 0.18, ease: 'easeOut' }}
                      style={{
                        position: 'absolute',
                        top: 8,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: 4,
                        height: 4,
                        borderRadius: '50%',
                        background: 'var(--text-subtle)',
                        opacity: 0.5,
                        pointerEvents: 'none',
                      }}
                    />
                  )}
                </AnimatePresence>

                <motion.span
                  animate={{
                    letterSpacing: isActive ? '-0.01em' : '0em',
                    color: isActive || isHovered ? 'var(--text-main)' : 'var(--text-muted)',
                  }}
                  transition={{ duration: 0.2 }}
                  style={{ position: 'relative', zIndex: 1, display: 'inline-block' }}
                >
                  {item.label}
                </motion.span>

                {/* Active sliding underline */}
                {isActive && (
                  <motion.div
                    layoutId="activeTabUnderline"
                    className="hs-nav-indicator"
                    transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                  />
                )}
              </motion.button>
            )
          })}
        </nav>

        {/* Right: Upgrade / Premium Active, Theme Toggle & User Profile & Sign Out */}
        <div className="hs-topbar-right">
          {!isPremium && (
            <motion.button
              type="button"
              className="btn-primary"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              style={{ height: '30px', fontSize: '12px', padding: '0 10px' }}
              onClick={() => handleSelectTab('pricing')}
            >
              Upgrade ₹99
            </motion.button>
          )}
          <ThemeToggle />

          <motion.button
            className={`hs-profile-chip ${activeTab === 'profile' ? 'active' : ''}`}
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleSelectTab('profile')}
            title="Profile & Settings"
          >
            <span className="hs-user-avatar">{initials}</span>
            <span>{displayName}</span>
            {isPremium && (
              <motion.span
                animate={{ opacity: [0.85, 1, 0.85] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                style={{ fontSize: '10px', fontWeight: 800, padding: '1px 6px', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.16)', color: 'var(--safe)', border: '1px solid rgba(16, 185, 129, 0.35)', letterSpacing: '0.04em' }}
              >
                PRO
              </motion.span>
            )}
          </motion.button>

          <motion.button
            className="hs-logout-btn"
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={onLogout}
            title="Sign Out"
          >
            <IconLogOut size={15} />
          </motion.button>
        </div>
      </motion.header>

      {/* Topbar shimmer line */}
      <div style={{ position: 'relative', height: '1px', overflow: 'hidden', background: 'var(--border)', flexShrink: 0 }}>
        <motion.div
          aria-hidden="true"
          animate={{ x: ['-100%', '200%'] }}
          transition={{ duration: 3.8, repeat: Infinity, repeatDelay: 5, ease: 'easeInOut' }}
          style={{
            position: 'absolute',
            inset: 0,
            width: '40%',
            background: 'linear-gradient(90deg, transparent, rgba(180,180,180,0.55), transparent)',
            pointerEvents: 'none',
          }}
        />
      </div>

      {/* ── Main Viewport with Route Transition ── */}
      <div className="hs-app-body">
        {/* Left mini-sidebar */}
        <AppSidebar
          activeTab={activeTab}
          stats={stats}
          history={history}
          isPremium={isPremium}
          onNavigate={handleSelectTab}
        />
        <main className="hs-main-viewport">
          {/* Dismissible Pro announcement strip */}
          <AnimatePresence>
            {!isPremium && !bannerDismissed && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                style={{ overflow: 'hidden', width: '100%' }}
              >
                <div
                  role="region"
                  aria-label="HireShield Pro Offer"
                  style={{
                    position: 'relative',
                    overflow: 'hidden',
                    width: '100%',
                    background: 'var(--bg-surface)',
                    borderBottom: '1px solid var(--border)',
                    padding: '9px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '16px',
                  }}
                >
                  {/* subtle shimmer sweep */}
                  <motion.div
                    aria-hidden="true"
                    animate={{ x: ['-100%', '200%'] }}
                    transition={{ duration: 3, repeat: Infinity, repeatDelay: 6, ease: 'easeInOut' }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '30%',
                      background: 'linear-gradient(90deg, transparent, rgba(160,160,160,0.07), transparent)',
                      pointerEvents: 'none',
                    }}
                  />

                  {/* PRO pill */}
                  <span style={{
                    fontSize: '9.5px',
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: 'var(--bg-app)',
                    background: 'var(--text-main)',
                    borderRadius: '5px',
                    padding: '3px 7px',
                    flexShrink: 0,
                  }}>
                    PRO
                  </span>

                  {/* message */}
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    Unlock all 9 ATS templates, full keyword review & AI bullet enhancement —{' '}
                    <strong style={{ color: 'var(--text-main)', fontWeight: 600 }}>₹99 one-time, lifetime access.</strong>
                  </span>

                  {/* CTA */}
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setUpgradeModalOpen(true)}
                    style={{
                      flexShrink: 0,
                      height: '28px',
                      padding: '0 14px',
                      fontSize: '12px',
                      fontWeight: 600,
                      borderRadius: '7px',
                      border: '1px solid var(--border)',
                      background: 'var(--bg-subtle)',
                      color: 'var(--text-main)',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Upgrade • ₹99
                  </motion.button>

                  {/* dismiss */}
                  <button
                    type="button"
                    aria-label="Dismiss"
                    onClick={() => setBannerDismissed(true)}
                    style={{
                      position: 'absolute',
                      right: 14,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-subtle)',
                      cursor: 'pointer',
                      fontSize: '16px',
                      lineHeight: 1,
                      padding: '2px 4px',
                    }}
                  >
                    ×
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 14, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.99 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              style={{ width: '100%' }}
            >
              {/* Dashboard Tab (Post-login Home) */}
              {activeTab === 'dashboard' && (
                <DashboardHome
                  displayName={displayName}
                  stats={stats}
                  history={history}
                  isPremium={isPremium}
                  onNavigateTab={(t) => handleSelectTab(t)}
                  onSelectScan={handleScanItemSelect}
                  onOpenUpgrade={() => setUpgradeModalOpen(true)}
                />
              )}

              {/* Pricing Tab (/pricing) */}
              {activeTab === 'pricing' && (
                <PricingPage
                  isPremium={isPremium}
                  onBuyPremium={() => setUpgradeModalOpen(true)}
                  onBack={handleBackFromResume}
                />
              )}

              {/* Scanner Tab */}
              {activeTab === 'scanner' && (() => {
                const isInputEmpty = !form.inputText || form.inputText.trim().length === 0
                const isInputTooShort = !isInputEmpty && form.inputText.trim().length < 20
                const activeScan = (isInputEmpty || isInputTooShort) ? null : currentScan
                const activeError = isInputTooShort
                  ? 'Job description is too short. Please enter at least 20 characters to analyze.'
                  : scanError

                return (
                  <PageContainer maxWidth="1200px">
                    <PageHeader
                      title="Job Risk Scanner"
                      subtitlePrefix="Verify job descriptions, compensation claims and recruiter identities against"
                      rotatingPhrases={['wire transfer fees', 'fake offer letters', 'Telegram recruiters', 'lookalike domains']}
                      subtitleSuffix="."
                    />

                    <div className="sa-scanner-layout">
                      <div className="sa-scanner-form-col">
                        <ScanForm
                          form={form}
                          loading={loading}
                          scanError={scanError}
                          token={token}
                          onFormChange={onFormChange}
                          onSubmit={onSubmit}
                        />

                        {!loading && activeScan?.ai_analysis?.summary ? (() => {
                          const ai = activeScan.ai_analysis
                          const verdictLabel = activeScan.verdict_label || (activeScan.verdict === 'safe' ? 'Likely Genuine' : activeScan.verdict === 'caution' ? 'Suspicious' : 'Likely Fake')
                          const aiColor =
                            activeScan.verdict === 'risky' ? 'var(--danger)' : activeScan.verdict === 'caution' ? 'var(--warn)' : 'var(--safe)'
                          const phrases = ai.highlighted_phrases || []
                          const genuineSignals = ai.genuine_signals || []
                          const verificationChecks = ai.verification_checks || []
                          const recruiterQuestions = ai.recruiter_questions || []
                          const modelShort = ai.model ? ai.model.split('/').pop() : 'Hybrid AI'
                          const sourceText = activeScan.input_text || form.inputText || ''

                          const renderHighlightedJobText = () => {
                            if (!sourceText || phrases.length === 0) return null
                            const escaped = phrases.map((p) => p.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
                            const rx = new RegExp(`(${escaped.join('|')})`, 'gi')
                            const parts = sourceText.slice(0, 1200).split(rx)
                            return (
                              <div style={{ marginTop: '12px', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '10px 12px', fontSize: '12px', lineHeight: 1.55, color: 'var(--text-muted)', maxHeight: '170px', overflowY: 'auto' }}>
                                <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase', marginBottom: '6px' }}>
                                  Highlighted Suspicious Lines
                                </div>
                                {parts.map((part, idx) => {
                                  const match = phrases.find((p) => p.phrase.toLowerCase() === part.toLowerCase())
                                  if (match) {
                                    return (
                                      <mark
                                        key={idx}
                                        title={match.explanation}
                                        style={{ background: 'rgba(239, 68, 68, 0.22)', color: '#fecaca', padding: '1px 4px', borderRadius: '4px' }}
                                      >
                                        {part}
                                      </mark>
                                    )
                                  }
                                  return <span key={idx}>{part}</span>
                                })}
                              </div>
                            )
                          }

                          return (
                            <motion.div
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.22 }}
                              className="result-card"
                              style={{
                                marginTop: '16px',
                                borderLeft: `2px solid ${aiColor}`
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
                                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)', letterSpacing: '0.05em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                                  ✦ AI Explanation
                                </span>
                                <span style={{ fontSize: '12px', fontWeight: 600, color: aiColor, whiteSpace: 'nowrap' }}>
                                  {verdictLabel} · {activeScan.risk_score ?? activeScan.confidence}/100
                                </span>
                              </div>

                              <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.6 }}>
                                {ai.summary}
                              </p>

                              {renderHighlightedJobText()}

                              {phrases.length > 0 && (
                                <ul style={{ margin: '12px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                  {phrases.map((item, idx) => (
                                    <li key={idx} style={{ fontSize: '12px', color: 'var(--text-main)', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: '6px', padding: '7px 10px', lineHeight: 1.45 }}>
                                      <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--danger)', marginRight: '6px' }}>
                                        [{item.category.replace('_', ' ')}]
                                      </span>
                                      <strong style={{ color: '#fecaca' }}>&ldquo;{item.phrase}&rdquo;</strong> — {item.explanation}
                                    </li>
                                  ))}
                                </ul>
                              )}

                              {genuineSignals.length > 0 && (
                                <div style={{ marginTop: '12px' }}>
                                  <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--safe)', textTransform: 'uppercase', marginBottom: '4px' }}>
                                    Genuine Signals
                                  </div>
                                  <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
                                    {genuineSignals.map((g, i) => <li key={i}>✓ {g}</li>)}
                                  </ul>
                                </div>
                              )}

                              {verificationChecks.length > 0 && (
                                <div style={{ marginTop: '12px' }}>
                                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#38bdf8', textTransform: 'uppercase', marginBottom: '4px' }}>
                                    Verification Checks
                                  </div>
                                  <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
                                    {verificationChecks.map((v, i) => <li key={i}>• {v}</li>)}
                                  </ul>
                                </div>
                              )}

                              {recruiterQuestions.length > 0 && (
                                <div style={{ marginTop: '12px' }}>
                                  <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-main)', textTransform: 'uppercase', marginBottom: '4px' }}>
                                    Questions to Ask the Recruiter
                                  </div>
                                  <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
                                    {recruiterQuestions.map((q, i) => <li key={i}>? {q}</li>)}
                                  </ul>
                                </div>
                              )}

                              {(ai.recruiter_reply || replyDraft) && (
                                <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-main)', textTransform: 'uppercase' }}>
                                      Suggested Reply to Recruiter (Editable)
                                    </span>
                                    <button
                                      type="button"
                                      className="btn-secondary"
                                      style={{ height: '24px', fontSize: '11px', padding: '0 8px' }}
                                      onClick={() => {
                                        navigator.clipboard?.writeText(replyDraft)
                                        setReplyCopied(true)
                                        setTimeout(() => setReplyCopied(false), 2000)
                                      }}
                                    >
                                      {replyCopied ? '✓ Copied' : 'Copy Reply'}
                                    </button>
                                  </div>
                                  <textarea
                                    rows={3}
                                    value={replyDraft}
                                    onChange={(e) => setReplyDraft(e.target.value)}
                                    style={{ width: '100%', fontSize: '12px' }}
                                  />
                                </div>
                              )}

                              <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '11px', color: 'var(--text-subtle)' }}>
                                <span>ML+Rules Score: {activeScan.risk_score ?? 'N/A'}/100 · {activeScan.employer_verified ? 'Domain Checked' : 'Company Not Verified'}</span>
                                <span style={{ fontFamily: 'monospace' }}>{modelShort}</span>
                              </div>
                            </motion.div>
                          )
                        })() : !loading && (
                          <div
                            className="result-card"
                            style={{
                              marginTop: '16px',
                              borderLeft: '2px solid rgba(56, 189, 248, 0.5)'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
                              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                                ✦ AI Review
                              </span>
                              <span style={{ fontSize: '11px', fontWeight: 600, color: '#38bdf8' }}>
                                HYBRID READY
                              </span>
                            </div>
                            <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: '0 0 10px', lineHeight: 1.55 }}>
                              Every scan runs our 7-layer ML + Rule Engine alongside live AI contextual review to catch subtle scams:
                            </p>
                            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12px', color: 'var(--text-subtle)' }}>
                              <li>• Social engineering, fake offer letters &amp; onboarding traps</li>
                              <li>• Unrealistic pay-to-experience &amp; urgency pressure checks</li>
                              <li>• Recruiter contact channel &amp; corporate domain alignment</li>
                            </ul>
                          </div>
                        )}

                        <div style={{ marginTop: '16px' }}>
                          <ScannerSidePanel
                            recentScans={history}
                            onSelectScan={handleScanItemSelect}
                          />
                        </div>
                      </div>
                      <div className="sa-scanner-result-col">
                        <ResultPanel
                          scan={activeScan}
                          token={token}
                          loading={loading}
                          scanError={activeError}
                          safeCount={stats.safe}
                          isPremium={isPremium}
                          onTailorResume={() => handleSelectTab('resume')}
                          onOpenUpgrade={() => setUpgradeModalOpen(true)}
                        />
                      </div>
                    </div>
                  </PageContainer>
                )
              })()}

              {/* ATS Resume Suite */}
              {activeTab === 'resume' && (
                <Suspense fallback={<div className="ats-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading Resume &amp; ATS Suite...</div>}>
                  <ResumeSuite
                    token={token}
                    initialJdText={currentScan?.input_text || form.inputText}
                    isPremium={isPremium}
                    onPremiumUnlocked={() => {
                      setIsPremium(true)
                      setBannerDismissed(true)
                      refreshPremium()
                    }}
                    onBack={handleBackFromResume}
                  />
                </Suspense>
              )}

              {/* Audit History Logs */}
              {activeTab === 'history' && (
                <HistoryPanel
                  history={history}
                  loading={historyLoading}
                  token={token}
                  onSelectScan={handleScanItemSelect}
                  onDeleteScan={onDeleteScan}
                  onUpdateScanStatus={onUpdateScanStatus}
                />
              )}

              {/* Batch Scanner */}
              {activeTab === 'batch' && (
                <BatchScanner
                  token={token}
                  onInspectScan={handleScanItemSelect}
                />
              )}

              {/* Domain Intel */}
              {activeTab === 'intel' && (
                <IntelPanel token={token} />
              )}

              {/* Profile & Settings */}
              {activeTab === 'profile' && (
                <ProfilePage
                  user={currentUser}
                  token={token}
                  stats={stats}
                  isPremium={isPremium}
                  receipt={receipt}
                  onOpenUpgrade={() => setUpgradeModalOpen(true)}
                  onUserUpdate={updated => {
                    setCurrentUser(updated)
                    if (onUserUpdate) onUserUpdate(updated)
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>

          {/* Floating AI Assistant Trigger */}
          <AiChatbot token={token} currentScan={currentScan} />
        </main>
      </div>

      <ResumeUpgradeModal
        isOpen={upgradeModalOpen}
        token={token}
        isPremium={isPremium}
        onClose={() => setUpgradeModalOpen(false)}
        onUnlocked={() => {
          setIsPremium(true)
          setUpgradeModalOpen(false)
          refreshPremium()
        }}
      />
    </div>
  )
}

