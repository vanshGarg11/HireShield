import { useState, useEffect } from 'react'
import type { AuthMode } from '../types'
import { BrandLogo } from './BrandLogo'
import { ThemeToggle } from './ThemeToggle'
import {
  WordByWordHeadline,
  MorphingText,
  SpotlightCard,
  ScrollReveal,
  CountUp
} from './ui/MotionPrimitives'

type LandingPageProps = {
  onOpenAuth: (mode: AuthMode) => void
  onPreloadScan?: (text: string) => void
}

const samplePresets = [
  {
    label: 'Standard Job',
    text: `Job Title: Senior Software Engineer\nCompany: CloudScale Technologies Inc.\nLocation: Austin, TX (Hybrid)\n\nResponsibilities:\n- Design and deploy reliable TypeScript, Node.js, and React web applications.\n- Collaborate with product managers and engineers.\n\nCompensation: $145,000 - $175,000/year + equity + full benefits.`
  },
  {
    label: 'Wire Transfer Scam',
    text: `Job Title: Remote Administrative Assistant\nSalary: $45.00/hour ($3,600 Weekly Guaranteed)\n\nURGENT OPENING! No prior experience required.\nYou must send a refundable registration fee of $250 via Western Union or wire transfer before receiving your home office equipment.`
  },
  {
    label: 'Telegram Trap',
    text: `Job Title: VIP Online Data Entry & Typist\nEarn $800 - $1,200 Daily from home! Instant hiring. Contact our HR manager exclusively on Telegram at @GlobalWealthRecruiter. You must purchase a software license key for $99 before starting.`
  }
]

const cyclingPlaceholders = [
  'Paste job posting text, email correspondence, or interview invitation...',
  'e.g. Remote Data Entry - Earn $3,500 weekly! Send $250 registration fee via Western Union...',
  'e.g. Instant hiring! Contact HR manager exclusively on Telegram @GlobalRecruiter...',
  'e.g. Senior Software Engineer at CloudScale Technologies Inc. - Full benefits & equity...'
]

const detectionPhrases = [
  'wire transfer fees',
  'fake offer letters',
  'Telegram recruiters',
  'lookalike domains'
]

export const LandingPage = ({ onOpenAuth, onPreloadScan }: LandingPageProps) => {
  const [inputText, setInputText] = useState('')
  const [inputError, setInputError] = useState('')
  const [placeholderIndex, setPlaceholderIndex] = useState(0)

  useEffect(() => {
    if (inputText.trim()) return
    const interval = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % cyclingPlaceholders.length)
    }, 4500)
    return () => clearInterval(interval)
  }, [inputText])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputText.trim()) {
      setInputError('Please enter a job description or message to scan.')
      return
    }
    if (onPreloadScan) {
      onPreloadScan(inputText.trim())
    }
    onOpenAuth('signup')
  }

  return (
    <div className="hireshield-app" style={{ position: 'relative', overflowX: 'hidden' }}>
      {/* ── Minimal Topbar ── */}
      <header className="hs-app-topbar" style={{ position: 'relative', zIndex: 10 }}>
        <div className="hs-topbar-left">
          <BrandLogo onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
        </div>

        <nav className="hs-nav-tabs" aria-label="Landing navigation">
          <a href="#how-it-works" className="hs-nav-tab">
            How it works
          </a>
          <a href="#metrics" className="hs-nav-tab">
            Coverage
          </a>
          <a href="#samples" className="hs-nav-tab">
            Examples
          </a>
        </nav>

        <div className="hs-topbar-right">
          <ThemeToggle />
          <button
            type="button"
            className="btn-ghost"
            onClick={() => onOpenAuth('login')}
          >
            Sign in
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onOpenAuth('signup')}
          >
            Get started
          </button>
        </div>
      </header>

      {/* ── Main Landing Content (Max 1040px) ── */}
      <main className="landing-shell" style={{ position: 'relative', zIndex: 1 }}>
        <section className="landing-hero">
          {/* Word-by-word fade-up with slight blur-to-sharp */}
          <WordByWordHeadline
            text="Detect fraudulent job postings and recruitment scams before applying."
            style={{ fontSize: '38px', fontWeight: 600, letterSpacing: '-0.025em', marginBottom: '14px' }}
          />

          <p style={{ fontSize: '15px', color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: '14px' }}>
            Analyze job descriptions, recruiter domains, and employment offers with machine learning and threat intelligence.
          </p>

          {/* Rotating short phrase after "Detects:" */}
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <span>Detects:</span>
            <MorphingText
              phrases={detectionPhrases}
              style={{ color: 'var(--text-main)', fontWeight: 500 }}
            />
          </div>

          {/* Single clean input box with spotlight border on landing page */}
          <SpotlightCard className="landing-input-card">
            <form onSubmit={handleSubmit}>
              <label htmlFor="landing-job-input">Job description or offer letter</label>
              <textarea
                id="landing-job-input"
                rows={4}
                placeholder={cyclingPlaceholders[placeholderIndex]}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value)
                  if (inputError) setInputError('')
                }}
              />

              {inputError && (
                <p style={{ color: 'var(--danger)', fontSize: '13px', marginTop: '6px' }}>
                  {inputError}
                </p>
              )}

              <div className="landing-input-row" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
                <div className="landing-presets" id="samples">
                  <span>Try sample:</span>
                  {samplePresets.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="preset-chip"
                      onClick={() => {
                        setInputText(preset.text)
                        setInputError('')
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <button type="submit" className="btn-primary">
                  Check a job now
                </button>
              </div>
            </form>
          </SpotlightCard>
        </section>

        {/* ── Key Metrics with Tabular Numbers & CountUp ── */}
        <section id="metrics" style={{ margin: '48px 0 24px' }}>
          <div className="kpi-row" style={{ maxWidth: '800px', margin: '0 auto' }}>
            <div className="kpi-cell">
              <small>Analysis checks</small>
              <strong><CountUp value={50} suffix="+" /></strong>
            </div>
            <div className="kpi-cell">
              <small>Detection model</small>
              <strong style={{ fontSize: '16px' }}>TF-IDF + NLP</strong>
            </div>
            <div className="kpi-cell">
              <small>Verification latency</small>
              <strong>&lt; <CountUp value={1} suffix="s" /></strong>
            </div>
            <div className="kpi-cell">
              <small>Scam patterns tracked</small>
              <strong><CountUp value={17800} suffix="+" /></strong>
            </div>
          </div>
        </section>

        {/* ── 3-Step Plain Text How It Works with Scroll Reveal ── */}
        <ScrollReveal>
          <section className="how-it-works-section" id="how-it-works">
            <h2 className="how-it-works-title">How detection works</h2>
            <div className="how-it-works-grid">
              <div className="how-step">
                <span className="how-step-num">01</span>
                <h3 className="how-step-heading">Submit posting</h3>
                <p className="how-step-text">
                  Paste the job description, recruiter email domain, or interview details you received.
                </p>
              </div>

              <div className="how-step">
                <span className="how-step-num">02</span>
                <h3 className="how-step-heading">Automated analysis</h3>
                <p className="how-step-text">
                  The scanner checks for payment demands, suspicious messaging channels, domain inconsistencies, and salary anomalies.
                </p>
              </div>

              <div className="how-step">
                <span className="how-step-num">03</span>
                <h3 className="how-step-heading">Actionable verdict</h3>
                <p className="how-step-text">
                  Receive an objective risk rating, specific red flags, and practical recommendations before you proceed.
                </p>
              </div>
            </div>
          </section>
        </ScrollReveal>

        {/* ── Sample Result Preview ── */}
        <ScrollReveal>
          <section style={{ margin: '48px auto 64px', maxWidth: '720px' }}>
            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
              <span style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-subtle)', textTransform: 'uppercase' }}>
                Sample Forensic Output
              </span>
              <h2 style={{ fontSize: '20px', fontWeight: 600, color: 'var(--text-main)', marginTop: '4px' }}>
                Instant, plain-language risk breakdown
              </h2>
            </div>

            <SpotlightCard style={{ padding: '24px' }}>
              <div className="verdict-header">
                <div className="verdict-status">
                  <span className="status-dot risky" />
                  <span style={{ color: 'var(--danger)', fontWeight: 600 }}>High Scam Risk</span>
                </div>
                <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>JOB AUDIT</span>
              </div>

              <div className="confidence-section">
                <div className="confidence-row">
                  <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Confidence</span>
                  <span className="confidence-score tabular-nums" style={{ color: 'var(--danger)' }}>96%</span>
                </div>
                <div className="thin-progress-track">
                  <div className="thin-progress-bar risky" style={{ width: '96%' }} />
                </div>
              </div>

              <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px', lineHeight: 1.55 }}>
                High probability fraud signals detected. Contains known recruitment scam markers such as upfront payments, wire transfers, or unverified chat-only interviews.
              </p>

              <div className="findings-section" style={{ borderTop: '1px solid var(--border)', paddingTop: '14px', marginBottom: '14px' }}>
                <div className="section-label">Identified Signals</div>
                <ul className="findings-list">
                  <li className="finding-item risky">
                    <span className="finding-dot" />
                    <span>Demands refundable $250 registration fee via wire transfer or Western Union</span>
                  </li>
                  <li className="finding-item risky">
                    <span className="finding-dot" />
                    <span>Directs applicant communication exclusively to Telegram handle @RecruiterVIP</span>
                  </li>
                  <li className="finding-item safe">
                    <span className="finding-dot" />
                    <span>Domain registered with verified DNS records</span>
                  </li>
                </ul>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>Scanned in 0.38s via NLP Threat Model</span>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ height: '32px', fontSize: '13px' }}
                  onClick={() => {
                    setInputText(samplePresets[1].text)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                >
                  Load this sample into scanner ↑
                </button>
              </div>
            </SpotlightCard>
          </section>
        </ScrollReveal>
      </main>
    </div>
  )
}
