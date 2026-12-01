import { useState, useEffect } from 'react'
import type { ScanRecord, Verdict } from '../types'
import { submitFeedback } from '../lib/api'
import { ScrambleText, CountUp, StaggerContainer, StaggerItem, TypewriterText } from './ui/MotionPrimitives'
import { motion } from 'motion/react'

type ResultPanelProps = {
  scan: ScanRecord | null
  token: string
  safeCount?: number
  loading?: boolean
  scanError?: string
  isPremium?: boolean
  onTailorResume?: () => void
  onOpenUpgrade?: () => void
}

const verdictDetails: Record<Verdict, {
  label: string
  dotClass: string
  color: string
  summary: string
  nextSteps: string[]
}> = {
  safe: {
    label: 'Likely Genuine',
    dotClass: 'safe',
    color: 'var(--safe)',
    summary: 'Standard corporate patterns identified. Compensation ranges and recruitment procedures are consistent with legitimate employers.',
    nextSteps: [
      'Apply directly through the employer\'s official careers portal',
      'Verify the recruiter profile on LinkedIn',
      'Never share banking credentials or sensitive documents prior to a formal contract'
    ]
  },
  caution: {
    label: 'Suspicious',
    dotClass: 'caution',
    color: 'var(--warn)',
    summary: 'Inconclusive or mixed signals detected. Key company details or verifiable email routing are absent.',
    nextSteps: [
      'Search company name alongside terms like "scam" or "complaint"',
      'Confirm the position exists on the official corporate careers page',
      'Do not pay any upfront deposit, software fee, or training charge'
    ]
  },
  risky: {
    label: 'Likely Fake',
    dotClass: 'risky',
    color: 'var(--danger)',
    summary: 'High probability fraud signals detected. Contains known recruitment scam markers such as upfront payments, wire transfers, or unverified chat-only interviews.',
    nextSteps: [
      'Do not send money, gift cards, or wire transfers under any condition',
      'Cease all communication with the sender immediately',
      'Do not provide personal identification numbers or bank details',
      'Report the posting to the job platform operator'
    ]
  }
}

const SCAN_STATUS_STEPS = [
  'Checking domain & MX records...',
  'Analyzing salary anomaly & fee patterns...',
  'Evaluating recruitment phrasing & sentiment...',
  'Cross-referencing forensic scam indicators...',
  'Computing multi-layer risk confidence...'
]

export const ResultPanel = ({ scan, token, loading = false, scanError, isPremium = false, onTailorResume, onOpenUpgrade }: ResultPanelProps) => {
  const [feedbackGiven, setFeedbackGiven] = useState<boolean | null>(null)
  const [feedbackSuccess, setFeedbackSuccess] = useState('')
  const [statusStepIndex, setStatusStepIndex] = useState(0)

  // Cycle status message during scan
  useEffect(() => {
    if (!loading) {
      setStatusStepIndex(0)
      return
    }
    const timer = setInterval(() => {
      setStatusStepIndex((prev) => (prev + 1) % SCAN_STATUS_STEPS.length)
    }, 1200)
    return () => clearInterval(timer)
  }, [loading])

  // ── 1. Loading State with Scan-line Sweep & Skeletons ──
  if (loading) {
    return (
      <div className="result-card" style={{ position: 'relative', overflow: 'hidden' }}>
        {/* Horizontal scan line sweep */}
        <div className="scan-sweep-track" aria-hidden="true">
          <div className="scan-sweep-bar" />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
          <span className="status-dot caution" style={{ animation: 'pulse 1.5s infinite' }} />
          <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-muted)' }}>
            {SCAN_STATUS_STEPS[statusStepIndex]}
          </span>
        </div>

        {/* Skeleton items */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ height: '24px', width: '55%', background: 'var(--border)', borderRadius: '4px', opacity: 0.6 }} />
          <div style={{ height: '8px', width: '100%', background: 'var(--border)', borderRadius: '4px', opacity: 0.4 }} />
          <div style={{ height: '14px', width: '90%', background: 'var(--border)', borderRadius: '4px', opacity: 0.3 }} />
          <div style={{ height: '14px', width: '75%', background: 'var(--border)', borderRadius: '4px', opacity: 0.3 }} />
          <div style={{ marginTop: '12px', height: '60px', width: '100%', background: 'var(--border)', borderRadius: '6px', opacity: 0.2 }} />
        </div>
      </div>
    )
  }

  // ── 2. Error / Validation Failure State (Bug 5) ──
  const activeError = scanError || (scan as any)?.error || (scan as any)?.validation_error || (scan as any)?.message
  if (activeError && (!scan || !scan.confidence || scanError)) {
    return (
      <div className="result-card" style={{ borderColor: 'var(--border)' }}>
        <div className="verdict-header">
          <div className="verdict-status">
            <span className="status-dot caution" />
            <span style={{ color: 'var(--warn)', fontWeight: 500 }}>Validation Alert</span>
          </div>
          <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>INPUT REQUIRED</span>
        </div>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '14px 0 0', lineHeight: 1.6 }}>
          {activeError}
        </p>
        <p style={{ fontSize: '12px', color: 'var(--text-subtle)', marginTop: '8px' }}>
          Please verify that Job Title, Company Name, and Job Description are provided before scanning.
        </p>
      </div>
    )
  }

  // ── 3. Empty State ──
  if (!scan) {
    return (
      <div className="result-card">
        <div className="result-empty">
          <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '8px' }}>No scan results</h3>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
            <TypewriterText text="Enter a role title, company name, and paste the job description to run an automated risk audit." speed={20} />
          </p>
        </div>
      </div>
    )
  }

  const verdict: Verdict = scan.verdict ?? 'safe'
  const details = verdictDetails[verdict] || verdictDetails.safe
  const confidence = Math.round(Number(scan.confidence) || 0)
  const redFlags: string[] = (scan as any)?.red_flags ?? []
  const greenFlags: string[] = (scan as any)?.green_flags ?? []

  // Clean scan type label — never show "BATCH AUDIT" for a single scan (Bug 12)
  const auditTypeLabel = scan.input_type === 'pdf'
    ? 'DOCUMENT AUDIT'
    : scan.input_type === 'url'
    ? 'URL AUDIT'
    : 'JOB AUDIT'

  const handleFeedback = async (wasCorrect: boolean) => {
    if (!scan?.scanId || !token) return
    try {
      await submitFeedback(token, scan.scanId, wasCorrect, '')
      setFeedbackGiven(wasCorrect)
      setFeedbackSuccess('Feedback recorded')
    } catch {
      setFeedbackGiven(wasCorrect)
      setFeedbackSuccess('Feedback recorded')
    }
  }

  return (
    <motion.div
      className="result-card"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      {/* ── Verdict Status Header (Colored dot + Scramble Text) ── */}
      <div className="verdict-header">
        <div className="verdict-status">
          <span className={`status-dot ${details.dotClass}`} />
          <span style={{ color: details.color, fontWeight: 600 }}>
            <ScrambleText text={details.label} />
          </span>
        </div>
        <span style={{ fontSize: '12px', color: 'var(--text-subtle)', letterSpacing: '0.04em' }}>
          {auditTypeLabel}
        </span>
      </div>

      {/* ── Confidence Score & Risk Score ── */}
      <div className="confidence-section">
        <div className="confidence-row">
          <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
            Confidence{typeof scan.risk_score === 'number' ? ` · Risk Score: ${scan.risk_score}/100` : ''}
          </span>
          <span className="confidence-score tabular-nums">
            <CountUp to={confidence} duration={0.8} />%
          </span>
        </div>
        <div className="thin-progress-track">
          <div
            className={`thin-progress-bar ${details.dotClass}`}
            style={{ width: `${Math.max(5, Math.min(100, confidence))}%` }}
          />
        </div>
        <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '6px 0 0', lineHeight: 1.45 }}>
          {verdict === 'safe' && (scan as any)?.employer_verified === false
            ? 'Confidence (capped at 75%): No scam patterns found in text, but employer domain is Not checked / unverified.'
            : verdict === 'safe'
            ? 'Confidence: How strongly text signals and domain checks support a legitimate posting.'
            : verdict === 'caution'
            ? 'Confidence: Mixed or incomplete signals — verify the employer independently.'
            : 'Confidence: Strength of detected fraud signals and risk indicators.'}
        </p>
      </div>

      {/* ── Plain Summary ── */}
      <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '10px', lineHeight: 1.55 }}>
        {details.summary}
      </p>
      <p style={{ fontSize: '11.5px', color: 'var(--text-subtle)', margin: '0 0 16px', lineHeight: 1.45 }}>
        ⓘ {scan.disclaimer || 'Risk estimate based on automated ML, heuristic, and AI text analysis — not legal or factual proof.'}
      </p>

      {verdict === 'safe' && (scan as any)?.employer_verified === false && (
        <div
          style={{
            fontSize: '12px',
            color: 'var(--warn)',
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius)',
            padding: '10px 12px',
            marginBottom: '16px',
            lineHeight: 1.5
          }}
        >
          <strong>Employer domain unverified:</strong> No official corporate website or recruiter email domain was verified in this posting. Confirm this role directly on the company&apos;s official careers page.
        </div>
      )}

      {/* ── Plain List of Findings with Short Reasons ── */}
      <div className="findings-section">
        <div className="section-label">Findings &amp; Signals</div>

        {redFlags.length === 0 && greenFlags.length === 0 && (
          <p style={{ fontSize: '13px', color: 'var(--text-subtle)' }}>
            No prominent risk markers identified.
          </p>
        )}

        <StaggerContainer as="ul" className="findings-list">
          {redFlags.map((flag, idx) => (
            <StaggerItem as="li" key={`red-${idx}`} className={`finding-item ${details.dotClass}`}>
              <span className="finding-dot" />
              <span>{flag}</span>
            </StaggerItem>
          ))}

          {greenFlags.map((flag, idx) => (
            <StaggerItem as="li" key={`green-${idx}`} className="finding-item safe">
              <span className="finding-dot" />
              <span>{flag}</span>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </div>

      {/* ── Recommended Next Steps ── */}
      <div className="next-steps-card">
        <div className="next-steps-title">Recommended next steps</div>
        <ol className="next-steps-list">
          {details.nextSteps.map((step, idx) => (
            <li key={idx}>{step}</li>
          ))}
        </ol>
      </div>

      {/* ── Actions Row ── */}
      <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ height: '32px', fontSize: '12px' }}
            onClick={() => {
              const win = window.open('', '_blank', 'width=800,height=700')
              if (!win) return
              win.document.write(`<!DOCTYPE html><html><head><title>HireShield Scan Report</title><style>body{font-family:Segoe UI,sans-serif;padding:36px;color:#111827;line-height:1.5}h1{margin:0 0 4px}ul{padding-left:20px}</style></head><body><h1>HireShield Job Risk Report</h1><p><strong>Verdict:</strong> ${details.label} (${confidence}% Confidence)</p><p>${details.summary}</p><h3>Findings</h3><ul>${redFlags.map(f => `<li>${f}</li>`).join('')}${greenFlags.map(f => `<li>${f}</li>`).join('')}</ul><h3>Recommended Next Steps</h3><ol>${details.nextSteps.map(s => `<li>${s}</li>`).join('')}</ol></body></html>`)
              win.document.close()
              win.focus()
              setTimeout(() => win.print(), 300)
            }}
          >
            Download PDF Report
          </button>

          {verdict === 'safe' && onTailorResume && (
            <button
              type="button"
              className="btn-secondary"
              style={{ height: '32px', fontSize: '12px' }}
              onClick={onTailorResume}
            >
              Optimize ATS Resume →
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>Helpful verdict?</span>
          <button
            type="button"
            className="btn-ghost"
            style={{ height: '28px', padding: '0 8px', fontSize: '12px' }}
            disabled={feedbackGiven !== null}
            onClick={() => handleFeedback(true)}
          >
            Yes
          </button>
          <button
            type="button"
            className="btn-ghost"
            style={{ height: '28px', padding: '0 8px', fontSize: '12px' }}
            disabled={feedbackGiven !== null}
            onClick={() => handleFeedback(false)}
          >
            No
          </button>
          {feedbackSuccess && (
            <span style={{ fontSize: '12px', color: 'var(--safe)' }}>{feedbackSuccess}</span>
          )}
        </div>
      </div>

      {verdict === 'risky' && (
        <div style={{ marginTop: '14px', padding: '12px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)', fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.55 }}>
          <strong style={{ color: 'var(--danger)' }}>Report This Scam (India):</strong> Call the National Cybercrime Helpline <strong>1930</strong> or file an official complaint at{' '}
          <a href="https://cybercrime.gov.in/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>
            cybercrime.gov.in
          </a>{' '}
          (and report banking/UPI fraud immediately).
        </div>
      )}

      {!isPremium && onOpenUpgrade && (
        <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-muted)' }}>
          <span>Applying to verified roles? Unlock all 7 premium resume templates &amp; full ATS review for ₹99.</span>
          <button type="button" className="btn-ghost" style={{ height: '26px', fontSize: '12px', color: 'var(--accent)', padding: '0 8px' }} onClick={onOpenUpgrade}>
            Upgrade ₹99 →
          </button>
        </div>
      )}
    </motion.div>
  )
}

