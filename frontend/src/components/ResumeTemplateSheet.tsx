import React from 'react'
import type { ResumeBuilderData } from '../types'
import type { TemplateId, PaperSize } from '../lib/resumeEnhancer'

type ResumeTemplateSheetProps = {
  id?: string
  data: ResumeBuilderData
  templateId: TemplateId
  accentHex: string
  paperSize: PaperSize
  isWatermarked: boolean
}

export const ResumeTemplateSheet: React.FC<ResumeTemplateSheetProps> = ({
  id,
  data,
  templateId,
  accentHex,
  paperSize,
  isWatermarked
}) => {
  const effectiveAccent = templateId === 'executive_serif' ? '#b45309' : accentHex
  const isSerif = templateId === 'executive_serif'
  const fontFamily = isSerif
    ? "'Georgia', 'Times New Roman', serif"
    : "'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"

  const activeExperience = data.experience.filter(exp => exp.company || exp.role || exp.description)
  const activeEducation = data.education.filter(edu => edu.institution || edu.degree)

  const formatDates = (exp: ResumeBuilderData['experience'][number]) => {
    if (exp.startDate || exp.endDate) {
      return [exp.startDate, exp.endDate].filter(Boolean).join(' – ')
    }
    return exp.duration
  }

  const getInitials = (name: string) => {
    const parts = (name || 'CN').trim().split(/\s+/).filter(Boolean)
    return parts.slice(0, 2).map(p => p[0].toUpperCase()).join('') || 'CN'
  }

  const sectionHeadingStyle: React.CSSProperties = {
    fontSize: templateId === 'tech_compact' ? '11px' : '12px',
    fontWeight: 800,
    textTransform: 'uppercase',
    letterSpacing: '0.07em',
    color: templateId === 'clean_ats' ? '#0f172a' : effectiveAccent,
    borderBottom: `1.5px solid ${templateId === 'clean_ats' ? '#111827' : effectiveAccent}`,
    paddingBottom: '3px',
    marginBottom: '8px'
  }

  const renderExperience = () => (
    activeExperience.length > 0 && (
      <div className="tpl-section" style={{ marginBottom: '14px' }}>
        <h2 style={sectionHeadingStyle}>Professional Experience</h2>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            borderLeft: templateId === 'timeline' ? `2px solid ${effectiveAccent}` : undefined,
            paddingLeft: templateId === 'timeline' ? '16px' : undefined
          }}
        >
          {activeExperience.map((exp, i) => (
            <div key={i} className="tpl-entry" style={{ position: 'relative' }}>
              {templateId === 'timeline' && (
                <span
                  style={{
                    position: 'absolute',
                    left: '-21px',
                    top: '4px',
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: effectiveAccent
                  }}
                />
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontWeight: 700, fontSize: '12.5px', color: '#0f172a', gap: '8px', flexWrap: 'wrap' }}>
                <span>
                  {exp.company || 'Company'}
                  {exp.location ? <span style={{ fontWeight: 500, color: '#64748b' }}> • {exp.location}</span> : null}
                </span>
                {formatDates(exp) && (
                  <span style={{ fontSize: '11px', fontWeight: 500, color: '#475569' }}>{formatDates(exp)}</span>
                )}
              </div>
              {exp.role && (
                <div style={{ fontSize: '11.5px', fontWeight: 600, fontStyle: isSerif ? 'italic' : 'normal', color: effectiveAccent, marginBottom: '3px' }}>
                  {exp.role}
                </div>
              )}
              {exp.description && (
                <div style={{ fontSize: '11.5px', color: '#334155', whiteSpace: 'pre-line', lineHeight: 1.48 }}>
                  {exp.description}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    )
  )

  const renderEducation = (darkBg = false) => (
    activeEducation.length > 0 && (
      <div className="tpl-section" style={{ marginBottom: '14px' }}>
        <h2
          style={{
            ...sectionHeadingStyle,
            color: darkBg ? '#ffffff' : sectionHeadingStyle.color,
            borderBottom: darkBg ? '1px solid rgba(255,255,255,0.35)' : sectionHeadingStyle.borderBottom
          }}
        >
          Education
        </h2>
        {activeEducation.map((edu, i) => (
          <div key={i} className="tpl-entry" style={{ marginBottom: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '12px', color: darkBg ? '#ffffff' : '#0f172a', gap: '8px' }}>
              <span>{edu.institution || 'Institution'}</span>
              {edu.year && <span style={{ fontSize: '11px', fontWeight: 500, color: darkBg ? 'rgba(255,255,255,0.8)' : '#475569' }}>{edu.year}</span>}
            </div>
            {edu.degree && <div style={{ fontSize: '11.5px', color: darkBg ? 'rgba(255,255,255,0.88)' : '#475569' }}>{edu.degree}</div>}
          </div>
        ))}
      </div>
    )
  )

  const renderSkills = (darkBg = false, asPills = false) => (
    data.skills.length > 0 && (
      <div className="tpl-section" style={{ marginBottom: '14px' }}>
        <h2
          style={{
            ...sectionHeadingStyle,
            color: darkBg ? '#ffffff' : sectionHeadingStyle.color,
            borderBottom: darkBg ? '1px solid rgba(255,255,255,0.35)' : sectionHeadingStyle.borderBottom
          }}
        >
          Technical Skills
        </h2>
        {asPills ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
            {data.skills.map((sk) => (
              <span
                key={sk}
                style={{
                  fontSize: '10.5px',
                  fontWeight: 600,
                  padding: '2px 7px',
                  borderRadius: '4px',
                  background: darkBg ? 'rgba(255,255,255,0.16)' : '#f1f5f9',
                  color: darkBg ? '#ffffff' : '#1e293b',
                  border: darkBg ? '1px solid rgba(255,255,255,0.28)' : '1px solid #cbd5e1'
                }}
              >
                {sk}
              </span>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: '11.5px', color: darkBg ? 'rgba(255,255,255,0.9)' : '#334155', lineHeight: 1.55 }}>
            {data.skills.join(' • ')}
          </div>
        )}
      </div>
    )
  )

  const renderSummary = () => (
    data.summary && (
      <div className="tpl-section" style={{ marginBottom: '14px' }}>
        <h2 style={sectionHeadingStyle}>Professional Summary</h2>
        <p style={{ fontSize: '11.5px', color: '#334155', margin: 0, lineHeight: 1.5 }}>{data.summary}</p>
      </div>
    )
  )

  const activeAchievements = (data.achievements || []).map((a) => String(a || '').trim()).filter(Boolean)

  const renderAchievements = () => (
    activeAchievements.length > 0 && (
      <div className="tpl-section" style={{ marginBottom: '14px' }}>
        <h2 style={sectionHeadingStyle}>Achievements &amp; Awards</h2>
        <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '11.5px', color: '#334155', lineHeight: 1.5 }}>
          {activeAchievements.map((ach, idx) => (
            <li key={idx} style={{ marginBottom: '3px' }}>{ach}</li>
          ))}
        </ul>
      </div>
    )
  )

  return (
    <div
      className="resume-sheet-container"
      style={{
        position: 'relative',
        maxWidth: paperSize === 'Letter' ? '816px' : '794px',
        margin: '0 auto'
      }}
    >
      <div
        className="resume-sheet-paper"
        id={id}
        style={{
          fontFamily,
          color: '#111827',
          background: '#ffffff',
          padding: templateId === 'navy_sidebar' || templateId === 'bold_header' ? 0 : templateId === 'tech_compact' ? '22px 26px' : '30px 34px',
          borderTop: templateId === 'executive_serif' ? `4px solid ${effectiveAccent}` : undefined,
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        {/* 1. NAVY SIDEBAR */}
        {templateId === 'navy_sidebar' ? (
          <div style={{ display: 'grid', gridTemplateColumns: '34% 1fr', minHeight: '700px' }}>
            <div style={{ background: effectiveAccent, color: '#ffffff', padding: '26px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <h1 style={{ fontSize: '20px', fontWeight: 800, color: '#ffffff', margin: '0 0 4px', textAlign: 'left' }}>
                  {data.fullName || 'Candidate Name'}
                </h1>
                {data.title && <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.88)', fontWeight: 600 }}>{data.title}</div>}
              </div>
              <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.9)', display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid rgba(255,255,255,0.25)', paddingTop: '10px' }}>
                {data.email && <span>{data.email}</span>}
                {data.phone && <span>{data.phone}</span>}
                {data.location && <span>{data.location}</span>}
                {data.website && <span>{data.website}</span>}
              </div>
              {renderSkills(true, true)}
              {renderEducation(true)}
            </div>
            <div style={{ padding: '26px 28px' }}>
              {renderSummary()}
              {renderExperience()}
              {renderAchievements()}
            </div>
          </div>
        ) : templateId === 'bold_header' ? (
          /* 2. BOLD HEADER */
          <div>
            <div style={{ background: effectiveAccent, color: '#ffffff', padding: '26px 34px' }}>
              <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#ffffff', margin: '0 0 4px', textAlign: 'left' }}>
                {data.fullName || 'Candidate Name'}
              </h1>
              {data.title && <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'rgba(255,255,255,0.92)', marginBottom: '8px' }}>{data.title}</div>}
              <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.85)', display: 'flex', flexWrap: 'wrap', gap: '6px 12px' }}>
                {data.email && <span>{data.email}</span>}
                {data.phone && <span>• {data.phone}</span>}
                {data.location && <span>• {data.location}</span>}
                {data.website && <span>• {data.website}</span>}
              </div>
            </div>
            <div style={{ padding: '24px 34px' }}>
              {renderSummary()}
              {renderSkills(false, true)}
              {renderExperience()}
              {renderAchievements()}
              {renderEducation()}
            </div>
          </div>
        ) : templateId === 'creative_split' ? (
          /* 7. CREATIVE SPLIT WITH INITIALS MONOGRAM */
          <div style={{ display: 'grid', gridTemplateColumns: '32% 1fr', gap: '22px' }}>
            <div style={{ borderRight: `2px solid ${effectiveAccent}`, paddingRight: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  width: '54px',
                  height: '54px',
                  borderRadius: '12px',
                  background: effectiveAccent,
                  color: '#ffffff',
                  fontSize: '20px',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  letterSpacing: '0.06em'
                }}
              >
                {getInitials(data.fullName)}
              </div>
              <div>
                <h1 style={{ fontSize: '19px', fontWeight: 800, margin: '0 0 2px', color: '#0f172a', textAlign: 'left' }}>
                  {data.fullName || 'Candidate Name'}
                </h1>
                {data.title && <div style={{ fontSize: '12px', fontWeight: 600, color: effectiveAccent }}>{data.title}</div>}
              </div>
              <div style={{ fontSize: '11px', color: '#475569', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {data.email && <span>{data.email}</span>}
                {data.phone && <span>{data.phone}</span>}
                {data.location && <span>{data.location}</span>}
                {data.website && <span>{data.website}</span>}
              </div>
              {renderSkills(false, true)}
              {renderEducation()}
            </div>
            <div>
              {renderSummary()}
              {renderExperience()}
              {renderAchievements()}
            </div>
          </div>
        ) : templateId === 'modern_cards' ? (
          /* 4. MODERN CARDS */
          <div>
            <div style={{ marginBottom: '14px', paddingBottom: '10px', borderBottom: `2px solid ${effectiveAccent}` }}>
              <h1 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 2px', color: '#0f172a', textAlign: 'left' }}>
                {data.fullName || 'Candidate Name'}
              </h1>
              {data.title && <div style={{ fontSize: '13px', fontWeight: 700, color: effectiveAccent, marginBottom: '4px' }}>{data.title}</div>}
              <div style={{ fontSize: '11px', color: '#475569', display: 'flex', flexWrap: 'wrap', gap: '4px 10px' }}>
                {data.email && <span>{data.email}</span>}
                {data.phone && <span>• {data.phone}</span>}
                {data.location && <span>• {data.location}</span>}
                {data.website && <span>• {data.website}</span>}
              </div>
            </div>
            {data.summary && (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px', marginBottom: '12px' }}>
                {renderSummary()}
              </div>
            )}
            {data.skills.length > 0 && (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px', marginBottom: '12px' }}>
                {renderSkills(false, true)}
              </div>
            )}
            {activeExperience.length > 0 && (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px', marginBottom: '12px' }}>
                {renderExperience()}
              </div>
            )}
            {activeAchievements.length > 0 && (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px', marginBottom: '12px' }}>
                {renderAchievements()}
              </div>
            )}
            {activeEducation.length > 0 && (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px' }}>
                {renderEducation()}
              </div>
            )}
          </div>
        ) : (
          /* CLEAN ATS, MODERN, TIMELINE, EXECUTIVE SERIF, TECH COMPACT */
          <div>
            <div
              style={{
                textAlign: templateId === 'clean_ats' || templateId === 'executive_serif' ? 'center' : 'left',
                borderBottom: templateId === 'executive_serif' ? `2px double ${effectiveAccent}` : `2px solid ${templateId === 'clean_ats' ? '#111827' : effectiveAccent}`,
                paddingBottom: '10px',
                marginBottom: '14px'
              }}
            >
              <h1 style={{ fontSize: templateId === 'tech_compact' ? '20px' : '24px', fontWeight: 800, margin: '0 0 2px', color: '#0f172a', textAlign: templateId === 'clean_ats' || templateId === 'executive_serif' ? 'center' : 'left' }}>
                {data.fullName || 'Candidate Name'}
              </h1>
              {data.title && (
                <div style={{ fontSize: '13px', fontWeight: 700, color: templateId === 'clean_ats' ? '#374151' : effectiveAccent, marginBottom: '5px', textTransform: templateId === 'executive_serif' ? 'uppercase' : 'none', letterSpacing: templateId === 'executive_serif' ? '0.08em' : 'normal' }}>
                  {data.title}
                </div>
              )}
              <div style={{ fontSize: '11px', color: '#475569', display: 'flex', justifyContent: templateId === 'clean_ats' || templateId === 'executive_serif' ? 'center' : 'flex-start', flexWrap: 'wrap', gap: '4px 10px' }}>
                {data.email && <span>{data.email}</span>}
                {data.phone && <span>• {data.phone}</span>}
                {data.location && <span>• {data.location}</span>}
                {data.website && <span>• {data.website}</span>}
              </div>
            </div>
            {renderSummary()}
            {renderSkills(false, templateId === 'modern' || templateId === 'tech_compact')}
            {renderExperience()}
            {renderAchievements()}
            {renderEducation()}
          </div>
        )}

        {/* Watermark Overlay for Unpaid Premium Preview */}
        {isWatermarked && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-around',
              overflow: 'hidden',
              userSelect: 'none'
            }}
          >
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                style={{
                  transform: 'rotate(-24deg)',
                  fontSize: '22px',
                  fontWeight: 800,
                  letterSpacing: '0.14em',
                  color: 'rgba(15, 23, 42, 0.12)',
                  textTransform: 'uppercase',
                  whiteSpace: 'nowrap'
                }}
              >
                PRO PREVIEW • UNLOCK ₹99 TO EXPORT
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
