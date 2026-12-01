import React from 'react'
import type { ScanRecord } from '../types'
import { StaggerContainer, StaggerItem, TypewriterText } from './ui/MotionPrimitives'
import { IconAlertTriangle, IconHistory } from './Icons'

type ScannerSidePanelProps = {
  recentScans: ScanRecord[]
  onSelectScan: (scan: ScanRecord) => void
}

const COMMON_RED_FLAGS = [
  {
    title: 'Upfront fee request',
    desc: 'Requests payment for software licenses, onboarding kits, background checks, or home equipment.'
  },
  {
    title: 'Chat-only recruitment',
    desc: 'Interviews and offers delivered exclusively over Telegram, WhatsApp, or Signal without formal corporate verification.'
  },
  {
    title: 'Free webmail addresses',
    desc: 'Recruiters communicating from @gmail.com, @yahoo.com, or @outlook.com instead of verified corporate domains.'
  },
  {
    title: 'Disproportionate compensation',
    desc: 'Guaranteed $50–$100/hr for entry-level tasks requiring minimal experience or unspecified duties.'
  },
  {
    title: 'Artificial urgency',
    desc: 'Pressure to sign contracts or disclose personal identification and banking details within hours.'
  }
]

export const ScannerSidePanel: React.FC<ScannerSidePanelProps> = ({
  recentScans,
  onSelectScan
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
      {/* ── 1. Common Red Flags Panel ── */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
          <IconAlertTriangle size={15} color="var(--warn)" />
          <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Common Scam Indicators
          </h3>
        </div>

        <StaggerContainer as="ul" style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px', padding: 0, margin: 0 }}>
          {COMMON_RED_FLAGS.map((flag, idx) => (
            <StaggerItem key={idx} as="li">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-main)' }}>
                  {flag.title}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  {flag.desc}
                </span>
              </div>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </div>

      {/* ── 2. Recent Scans List (Last 3) ── */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconHistory size={15} color="var(--text-muted)" />
            <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Recent Scans
            </h3>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-subtle)', fontVariantNumeric: 'tabular-nums' }}>
            LAST {Math.min(recentScans.length, 3)}
          </span>
        </div>

        {recentScans.length === 0 ? (
          <div style={{ padding: '12px 0', fontSize: '12px', color: 'var(--text-muted)' }}>
            <TypewriterText text="No previous scan records yet. Run your first audit." speed={24} />
          </div>
        ) : (
          <StaggerContainer as="div" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {recentScans.slice(0, 3).map((item) => {
              const id = item.scanId ?? item.id
              const text = item.input_text || ''
              const titleMatch = text.match(/(?:^|\n)\s*(?:Job\s*Title|Title|Position|Role)\s*:\s*([^\n\r]+)/i)
              const compMatch = text.match(/(?:^|\n)\s*(?:Company\s*Name|Company|Employer|Organization)\s*:\s*([^\n\r]+)/i)
              const title = (item as any).job_title || (titleMatch ? titleMatch[1].trim() : '') || 'Job Posting Audit'
              const company = (item as any).company_name || (compMatch ? compMatch[1].trim() : '') || 'Company not specified'
              const verdict = item.verdict || 'safe'
              const dotColor = verdict === 'risky' ? 'var(--danger)' : verdict === 'caution' ? 'var(--warn)' : 'var(--safe)'
              const conf = Math.round(Number(item.confidence) || 0)

              return (
                <StaggerItem key={id}>
                  <button
                    type="button"
                    onClick={() => onSelectScan(item)}
                    style={{
                      width: '100%',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius)',
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      cursor: 'pointer',
                      textAlign: 'left',
                      height: 'auto',
                      transition: 'background-color var(--transition), border-color var(--transition)'
                    }}
                    className="recent-scan-link"
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flex: 1 }}>
                      <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {title}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {company}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: dotColor }} />
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                        {conf}%
                      </span>
                    </div>
                  </button>
                </StaggerItem>
              )
            })}
          </StaggerContainer>
        )}
      </div>
    </div>
  )
}
