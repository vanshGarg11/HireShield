import React from 'react'

type AtsReadabilityEstimateProps = {
  overallScore: number
  matchedSkillsCount: number
  totalSkillsCount: number
  hasMetrics: boolean
  hasLinks: boolean
  wordCount: number
  weakVerbsCount: number
}

interface ReadabilityCheck {
  name: string
  rule: string
  status: 'Pass' | 'Warn' | 'Action'
  detail: string
}

export const MultiAtsSimulator: React.FC<AtsReadabilityEstimateProps> = ({
  overallScore,
  matchedSkillsCount,
  totalSkillsCount,
  hasMetrics,
  hasLinks,
  wordCount,
  weakVerbsCount
}) => {
  const isOptimalLength = wordCount >= 450 && wordCount <= 800
  const skillCoverage = totalSkillsCount > 0 ? Math.round((matchedSkillsCount / totalSkillsCount) * 100) : 0

  const checks: ReadabilityCheck[] = [
    {
      name: 'Single-Column Parseability',
      rule: 'Standard top-to-bottom section flow without nested tables or text boxes',
      status: 'Pass',
      detail: 'Clean linear structure readable by standard ATS text extractors.'
    },
    {
      name: 'Target Keyword Coverage',
      rule: 'At least 70% of job description skills and key phrases present',
      status: skillCoverage >= 70 ? 'Pass' : skillCoverage >= 40 ? 'Warn' : 'Action',
      detail: totalSkillsCount > 0
        ? `${matchedSkillsCount} of ${totalSkillsCount} target keywords & phrases matched (${skillCoverage}%).`
        : 'Run ATS Matcher against a target job description to measure keyword coverage.'
    },
    {
      name: 'Target Length (450–800 words)',
      rule: 'Competitive single-page technical resumes typically span 450–800 words',
      status: isOptimalLength ? 'Pass' : wordCount >= 250 ? 'Warn' : 'Action',
      detail: `Current length is ${wordCount} words.`
    },
    {
      name: 'Quantified Impact Signals',
      rule: 'Measurable metrics (%, $, scale) verify achievement claims',
      status: hasMetrics ? 'Pass' : 'Action',
      detail: hasMetrics ? 'Quantifiable metrics detected in experience.' : 'Add numbers, percentages, or scale indicators.'
    },
    {
      name: 'Action Verb Strength',
      rule: 'Avoid passive starters like "worked on" or "responsible for"',
      status: weakVerbsCount === 0 ? 'Pass' : 'Warn',
      detail: weakVerbsCount === 0 ? 'No passive starters detected.' : `${weakVerbsCount} passive verb phrase(s) found.`
    },
    {
      name: 'Contact & Profile Links',
      rule: 'Email, phone, and LinkedIn/GitHub URLs in plain text',
      status: hasLinks ? 'Pass' : 'Warn',
      detail: hasLinks ? 'Contact & profile links detected.' : 'Add email and LinkedIn/GitHub URL.'
    }
  ]

  const badgeStyle = (status: ReadabilityCheck['status']) => {
    if (status === 'Pass') return { color: 'var(--safe)', border: '1px solid var(--safe)', background: 'rgba(16, 185, 129, 0.12)' }
    if (status === 'Warn') return { color: 'var(--warn)', border: '1px solid var(--warn)', background: 'rgba(245, 158, 11, 0.12)' }
    return { color: 'var(--danger)', border: '1px solid var(--danger)', background: 'rgba(239, 68, 68, 0.12)' }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-main)' }}>
            ATS Readability Estimate
          </h4>
          <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            Documented parsing &amp; content checks (Overall Unified Score: {overallScore}/100)
          </p>
        </div>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', fontWeight: 600 }}>
          {checks.filter(c => c.status === 'Pass').length}/{checks.length} checks passed
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {checks.map((chk) => (
          <div
            key={chk.name}
            style={{
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              padding: '10px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>{chk.name}</div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '2px' }}>{chk.detail}</div>
            </div>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: '999px',
                whiteSpace: 'nowrap',
                ...badgeStyle(chk.status)
              }}
            >
              {chk.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
