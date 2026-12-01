import React from 'react'
import { motion } from 'motion/react'
import type { ScanRecord, ScanStats, ResumeBuilderData } from '../types'
import { PageContainer } from './ui/PageContainer'
import { PageHeader } from './ui/PageHeader'
import { CountUp, StaggerContainer, StaggerItem, SpotlightCard, ScrollReveal } from './ui/MotionPrimitives'
import { ResumeTemplateSheet } from './ResumeTemplateSheet'

const PROMO_SAMPLE: ResumeBuilderData = {
  fullName: 'Alex Mercer',
  title: 'Senior Full-Stack Engineer',
  email: 'alex@email.com',
  phone: '(512) 555-0192',
  location: 'Austin, TX',
  website: 'linkedin.com/in/alexmercer',
  summary: 'Senior engineer with 6+ years building distributed cloud APIs and web apps.',
  skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Docker', 'AWS'],
  experience: [
    {
      company: 'CloudTech Solutions',
      location: 'Austin, TX',
      role: 'Senior Software Engineer',
      startDate: '2022',
      endDate: 'Present',
      duration: '2022 - Present',
      description: '• Architected microservices serving 1.2M daily users.'
    }
  ],
  education: [{ institution: 'UT Austin', degree: 'B.S. Computer Science', year: '2019' }],
  projects: []
}

type DashboardHomeProps = {
  displayName: string
  stats: ScanStats
  history: ScanRecord[]
  isPremium: boolean
  onNavigateTab: (tab: 'scanner' | 'resume' | 'history' | 'batch' | 'intel' | 'pricing') => void
  onSelectScan: (scan: ScanRecord) => void
  onOpenUpgrade: () => void
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  displayName,
  stats,
  history,
  isPremium,
  onNavigateTab,
  onSelectScan,
  onOpenUpgrade
}) => {
  const lastResumeScore = (() => {
    try {
      const raw = sessionStorage.getItem('hireshield-resume-draft')
      if (!raw) return null
      const parsed = JSON.parse(raw)
      return parsed?.matchResult?.matchScore ?? null
    } catch {
      return null
    }
  })()

  const recentLookups: Array<{ id: string; query: string; type: string; status: string }> = (() => {
    try {
      const raw = localStorage.getItem('hireshield-intel-lookups')
      return raw ? JSON.parse(raw).slice(0, 4) : []
    } catch {
      return []
    }
  })()

  return (
    <PageContainer maxWidth="1200px">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <PageHeader
          title={`Welcome back, ${displayName}`}
          subtitlePrefix="Monitor job scam audits, domain checks, and resume readiness with"
          rotatingPhrases={['real-time risk scoring', 'domain verification', 'ATS resume checks']}
          subtitleSuffix=""
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          style={{
            marginTop: '18px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '5px 12px',
            borderRadius: '999px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--text-muted)'
          }}
        >
          <span style={{ position: 'relative', display: 'inline-flex', width: '8px', height: '8px' }}>
            <motion.span
              animate={{ scale: [1, 1.9, 1], opacity: [0.7, 0, 0.7] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                background: '#10b981'
              }}
            />
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }} />
          </span>
          <span>Protection Active</span>
        </motion.div>
      </div>

      {/* KPI Row */}
      <div
        className="kpi-row"
        style={{
          marginBottom: '24px',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))'
        }}
      >
        {[
          { label: 'Total Scans', value: stats.total, color: undefined, suffix: '' },
          { label: 'Low Risk (Safe)', value: stats.safe, color: 'var(--safe)', suffix: '' },
          { label: 'Caution', value: stats.caution, color: 'var(--warn)', suffix: '' },
          { label: 'High Scam Risk', value: stats.risky, color: 'var(--danger)', suffix: '' },
          { label: 'Last Resume Score', value: lastResumeScore, color: 'var(--accent)', suffix: '%' }
        ].map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            className="kpi-cell"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.3, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="kpi-label">{kpi.label}</div>
            <div className="kpi-value tabular-nums" style={kpi.color ? { color: kpi.color } : undefined}>
              {kpi.value !== null ? (
                <>
                  <CountUp to={kpi.value} duration={0.7} />
                  {kpi.suffix}
                </>
              ) : (
                '—'
              )}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Quick Actions */}
      <StaggerContainer as="div" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <StaggerItem style={{ height: '100%' }}>
          <motion.button
            type="button"
            className="ats-card"
            whileHover={{ y: -3, scale: 1.01 }}
            whileTap={{ scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            style={{ width: '100%', height: '100%', textAlign: 'left', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px', cursor: 'pointer' }}
            onClick={() => onNavigateTab('scanner')}
          >
            <strong style={{ fontSize: '15px', color: 'var(--text-main)' }}>Scan a Job Posting →</strong>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'normal', lineHeight: 1.45 }}>Check job text, URL, or PDF for scam signals (Free).</span>
          </motion.button>
        </StaggerItem>
        <StaggerItem style={{ height: '100%' }}>
          <motion.button
            type="button"
            className="ats-card"
            whileHover={{ y: -3, scale: 1.01 }}
            whileTap={{ scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            style={{ width: '100%', height: '100%', textAlign: 'left', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px', cursor: 'pointer' }}
            onClick={() => onNavigateTab('resume')}
          >
            <strong style={{ fontSize: '15px', color: 'var(--text-main)' }}>ATS Resume Builder →</strong>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'normal', lineHeight: 1.45 }}>Match against JDs and export clean A4/Letter PDFs.</span>
          </motion.button>
        </StaggerItem>
        <StaggerItem style={{ height: '100%' }}>
          <motion.button
            type="button"
            className="ats-card"
            whileHover={{ y: -3, scale: 1.01 }}
            whileTap={{ scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            style={{ width: '100%', height: '100%', textAlign: 'left', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px', cursor: 'pointer' }}
            onClick={() => onNavigateTab('intel')}
          >
            <strong style={{ fontSize: '15px', color: 'var(--text-main)' }}>Domain &amp; Email Intel →</strong>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'normal', lineHeight: 1.45 }}>Verify recruiter MX, SPF/DMARC, RDAP age &amp; lookalikes.</span>
          </motion.button>
        </StaggerItem>
        <StaggerItem style={{ height: '100%' }}>
          <motion.button
            type="button"
            className="ats-card"
            whileHover={{ y: -3, scale: 1.01 }}
            whileTap={{ scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            style={{ width: '100%', height: '100%', textAlign: 'left', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px', cursor: 'pointer' }}
            onClick={() => onNavigateTab('history')}
          >
            <strong style={{ fontSize: '15px', color: 'var(--text-main)' }}>Audit History →</strong>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'normal', lineHeight: 1.45 }}>Inspect past scans, export CSV, or re-open audits.</span>
          </motion.button>
        </StaggerItem>
      </StaggerContainer>

      {/* Main 2-Column Grid: Recent Scans + Domain Lookups */}
      <div className="ats-grid" style={{ marginBottom: '24px', alignItems: 'stretch' }}>
        <div className="ats-card">
          <div className="ats-card-header">
            <h3>Recent Scans</h3>
            <button type="button" className="btn-ghost" style={{ fontSize: '12px', height: '28px' }} onClick={() => onNavigateTab('history')}>
              View all →
            </button>
          </div>
          {history.length === 0 ? (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
              No scans yet. Run your first job check in the Scanner tab.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {history.slice(0, 4).map((s, idx) => {
                const text = s.input_text || ''
                const tMatch = text.match(/(?:^|\n)\s*(?:Job\s*Title|Title|Role)\s*:\s*([^\n\r]+)/i)
                const title = (s as any).job_title || (tMatch ? tMatch[1].trim() : text.slice(0, 50))
                return (
                  <motion.button
                    key={String(s.scanId ?? s.id ?? idx)}
                    type="button"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    whileHover={{ x: 4 }}
                    transition={{ duration: 0.22, delay: idx * 0.05 }}
                    onClick={() => onSelectScan(s)}
                    style={{
                      width: '100%',
                      height: 'auto',
                      padding: '10px 12px',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      cursor: 'pointer'
                    }}
                  >
                    <span style={{ fontSize: '13px', color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {title}
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: s.verdict === 'safe' ? 'var(--safe)' : s.verdict === 'caution' ? 'var(--warn)' : 'var(--danger)' }}>
                      {s.verdict}
                    </span>
                  </motion.button>
                )
              })}
            </div>
          )}
        </div>

        <div className="ats-card">
          <div className="ats-card-header">
            <h3>Recent Domain Lookups</h3>
            <button type="button" className="btn-ghost" style={{ fontSize: '12px', height: '28px' }} onClick={() => onNavigateTab('intel')}>
              Open Intel →
            </button>
          </div>
          {recentLookups.length === 0 ? (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
              No domain lookups recorded yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {recentLookups.map((item, idx) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  whileHover={{ x: 4 }}
                  transition={{ duration: 0.22, delay: idx * 0.05 }}
                  style={{
                    padding: '10px 12px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '13px'
                  }}
                >
                  <span style={{ color: 'var(--text-main)' }}>{item.query}</span>
                  <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: item.status === 'safe' ? 'var(--safe)' : item.status === 'caution' ? 'var(--warn)' : 'var(--danger)' }}>
                    {item.status}
                  </span>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Free vs Premium Promo Card + Template Previews (Hidden once Premium is active) */}
      {!isPremium && (
        <ScrollReveal>
          <SpotlightCard
            className="ats-card"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '24px',
              alignItems: 'center'
            }}
          >
          <div>
            <div
              style={{
                display: 'inline-block',
                fontSize: '10px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
                color: 'var(--bg-surface)',
                background: 'var(--text-main)',
                padding: '3px 8px',
                borderRadius: '6px',
                marginBottom: '10px'
              }}
            >
              Optional Upgrade • One-Time ₹99
            </div>
            <h3 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 8px' }}>
              Unlock Full Resume Review &amp; 7 Premium Templates
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 14px', lineHeight: 1.55 }}>
              Job scam detection and basic ATS scoring stay free. Upgrade once via Razorpay for line-by-line review, missing keyword suggestions, bullet enhancement, and all premium PDF templates.
            </p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button type="button" className="btn-primary" onClick={onOpenUpgrade}>
                Buy Premium ₹99
              </button>
              <button type="button" className="btn-secondary" onClick={() => onNavigateTab('pricing')}>
                Compare Free vs Premium
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            {(['navy_sidebar', 'bold_header'] as const).map((tplId) => (
              <div
                key={tplId}
                style={{
                  width: '140px',
                  height: '165px',
                  overflow: 'hidden',
                  borderRadius: '6px',
                  border: '1px solid var(--border)',
                  background: '#ffffff',
                  boxShadow: '0 8px 20px rgba(0,0,0,0.25)'
                }}
              >
                <div style={{ width: '750px', transform: 'scale(0.186)', transformOrigin: 'top left' }}>
                  <ResumeTemplateSheet data={PROMO_SAMPLE} templateId={tplId} accentHex="#1e3a5f" paperSize="A4" isWatermarked={false} />
                </div>
              </div>
            ))}
          </div>
          </SpotlightCard>
        </ScrollReveal>
      )}
    </PageContainer>
  )
}
