import React, { useState } from 'react'
import type { ResumeBuilderData } from '../types'
import {
  RESUME_TEMPLATES,
  ACCENT_COLORS,
  type TemplateId,
  type PaperSize,
  type ResumeTier
} from '../lib/resumeEnhancer'
import { ResumeTemplateSheet } from './ResumeTemplateSheet'

const THUMBNAIL_SAMPLE_DATA: ResumeBuilderData = {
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
      description: '• Architected microservices serving 1.2M daily users.\n• Reduced API latency by 38% via Redis caching.'
    },
    {
      company: 'Apex Digital',
      location: 'Dallas, TX',
      role: 'Software Engineer',
      startDate: '2019',
      endDate: '2022',
      duration: '2019 - 2022',
      description: '• Built React dashboards and Node.js REST APIs.'
    }
  ],
  education: [
    {
      institution: 'UT Austin',
      degree: 'B.S. Computer Science',
      year: '2019'
    }
  ],
  projects: []
}

type TemplateGalleryProps = {
  selectedTemplate: TemplateId
  selectedAccent: string
  paperSize: PaperSize
  resumeTier: ResumeTier
  onSelectTemplate: (id: TemplateId) => void
  onSelectAccent: (hex: string) => void
  onSelectPaperSize: (size: PaperSize) => void
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  selectedTemplate,
  selectedAccent,
  paperSize,
  resumeTier,
  onSelectTemplate,
  onSelectAccent,
  onSelectPaperSize
}) => {
  const [tierFilter, setTierFilter] = useState<'all' | 'free' | 'premium'>('all')
  const [atsFilter, setAtsFilter] = useState<'all' | 'ats_safe' | 'design'>('all')

  const filteredTemplates = RESUME_TEMPLATES.filter((t) => {
    if (tierFilter !== 'all' && t.tier !== tierFilter) return false
    if (atsFilter === 'ats_safe' && !t.atsSafe) return false
    if (atsFilter === 'design' && t.atsSafe) return false
    return true
  })

  const activeMeta = RESUME_TEMPLATES.find((t) => t.id === selectedTemplate)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '12px', padding: '16px' }}>
      {/* Filters & Controls Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Templates ({filteredTemplates.length}):
          </span>
          {(['all', 'free', 'premium'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`enhancv-hl-btn ${tierFilter === f ? 'active' : ''}`}
              onClick={() => setTierFilter(f)}
            >
              {f === 'all' ? 'All' : f === 'free' ? 'Free (2)' : 'Premium (7)'}
            </button>
          ))}
          {(['all', 'ats_safe', 'design'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`enhancv-hl-btn ${atsFilter === f ? 'active' : ''}`}
              onClick={() => setAtsFilter(f)}
            >
              {f === 'all' ? 'All Layouts' : f === 'ats_safe' ? '✓ ATS-Safe' : '✦ Design'}
            </button>
          ))}
        </div>

        {/* Accent Colors & Paper Size */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>Accent:</span>
            {ACCENT_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                className="tpl-accent-swatch"
                title={c.name}
                aria-label={`Accent color ${c.name}`}
                onClick={() => onSelectAccent(c.hex)}
                style={{
                  background: c.hex,
                  border: selectedAccent === c.hex ? '2px solid #ffffff' : '1px solid var(--border)',
                  boxShadow: selectedAccent === c.hex ? `0 0 0 2px ${c.hex}` : 'none',
                  cursor: 'pointer'
                }}
              />
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>Paper:</span>
            {(['A4', 'Letter'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                className={`enhancv-hl-btn ${paperSize === sz ? 'active' : ''}`}
                onClick={() => onSelectPaperSize(sz)}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Horizontal Strip of Real Scaled Template Thumbnails */}
      <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '6px' }}>
        {filteredTemplates.map((tpl) => {
          const isSelected = selectedTemplate === tpl.id
          const isLocked = tpl.tier === 'premium' && resumeTier === 'free'
          return (
            <button
              key={tpl.id}
              type="button"
              className="tpl-card-btn"
              onClick={() => onSelectTemplate(tpl.id)}
              style={{
                flex: '0 0 138px',
                background: isSelected ? 'rgba(59, 130, 246, 0.14)' : 'var(--bg-subtle)',
                border: isSelected ? `1.5px solid ${selectedAccent}` : '1px solid var(--border)',
                cursor: 'pointer'
              }}
            >
              {/* Real Scaled Preview of the Actual Template */}
              <div
                style={{
                  width: '120px',
                  height: '92px',
                  overflow: 'hidden',
                  borderRadius: '4px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  position: 'relative',
                  pointerEvents: 'none'
                }}
              >
                <div style={{ width: '750px', transform: 'scale(0.16)', transformOrigin: 'top left' }}>
                  <ResumeTemplateSheet
                    data={THUMBNAIL_SAMPLE_DATA}
                    templateId={tpl.id}
                    accentHex={selectedAccent}
                    paperSize="A4"
                    isWatermarked={false}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {isLocked ? `🔒 ${tpl.name}` : tpl.name}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                <span style={{ fontSize: '10px', color: tpl.atsSafe ? 'var(--safe)' : 'var(--warn)', fontWeight: 600 }}>
                  {tpl.atsSafe ? 'ATS-safe' : 'Design'}
                </span>
                <span style={{ fontSize: '10px', color: tpl.tier === 'free' ? 'var(--text-muted)' : 'var(--accent)', fontWeight: 600 }}>
                  {tpl.tier === 'free' ? 'Free' : 'Pro'}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {activeMeta && !activeMeta.atsSafe && (
        <div style={{ fontSize: '12px', color: 'var(--warn)', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '8px', padding: '8px 12px' }}>
          <strong>Design Layout ({activeMeta.name}):</strong> Great for direct recruiter outreach. For strict legacy ATS portals, consider an <strong>ATS-safe</strong> single-column template (Clean ATS, Modern, Bold Header, Executive Serif, or Tech Compact).
        </div>
      )}
    </div>
  )
}
