import React, { useState, useMemo } from 'react'
import type { ResumeMatchResult, ResumeAuditIssue, HighlightToken, KeywordLineOption, TailorSection } from '../types'
import { parseResumeDocument } from '../lib/resumeParser'
import { addKeywordWithAiApi } from '../lib/api'
import { MultiAtsSimulator } from './MultiAtsSimulator'
import { InteractivePdfViewer } from './InteractivePdfViewer'
import { IconCheckCircle, IconAlertTriangle } from './Icons'

type EnhancvResumeViewerProps = {
  resumeText: string
  setResumeText: React.Dispatch<React.SetStateAction<string>>
  matchResult: ResumeMatchResult
  resumeFileUrl?: string | null
  resumeFileName?: string | null
  token?: string
  jobText?: string
  jobTitle?: string
  isPremium?: boolean
  onUnlockFullReview?: () => void
  onRecalculate?: (updatedText?: string) => void
  onAddSkill?: (skill: string) => void
  onInsertKeywordLine?: (section: TailorSection, line: string, keyword: string) => void
  onSwitchToBuilder?: () => void
}

type RightViewMode = 'original_pdf' | 'formatted' | 'multi_ats' | 'audit_cards' | 'raw_text'
type HighlightFilter = 'all' | 'matched' | 'metric' | 'weak_verb' | 'power_verb' | 'cliche'

export const EnhancvResumeViewer: React.FC<EnhancvResumeViewerProps> = ({
  resumeText,
  setResumeText,
  matchResult,
  resumeFileUrl = null,
  resumeFileName = null,
  token = '',
  jobText = '',
  jobTitle = '',
  isPremium = false,
  onUnlockFullReview,
  onRecalculate,
  onAddSkill,
  onInsertKeywordLine,
  onSwitchToBuilder
}) => {
  const [rightViewMode, setRightViewMode] = useState<RightViewMode>(() =>
    resumeFileUrl ? 'original_pdf' : 'formatted'
  )

  React.useEffect(() => {
    if (resumeFileUrl && rightViewMode === 'formatted') {
      setRightViewMode('original_pdf')
    }
  }, [resumeFileUrl])
  const [hlFilter, setHlFilter] = useState<HighlightFilter>('all')
  const [activeCategoryTab, setActiveCategoryTab] = useState<'content' | 'keywords' | 'format'>('content')
  const [activePopover, setActivePopover] = useState<{
    token: HighlightToken
    id: string
  } | null>(null)

  // Feature 2: Missing keyword "Add with AI" state
  const [confirmSkill, setConfirmSkill] = useState<string | null>(null)
  const [kwLoading, setKwLoading] = useState(false)
  const [kwError, setKwError] = useState('')
  const [kwOptions, setKwOptions] = useState<KeywordLineOption[]>([])
  const [kwDrafts, setKwDrafts] = useState<Record<string, string>>({})
  const [kwActiveSkill, setKwActiveSkill] = useState<string | null>(null)

  const handleGenerateKeywordLines = async (skill: string) => {
    if (!token) {
      setKwError('Sign in required to generate AI lines.')
      return
    }
    setKwActiveSkill(skill)
    setConfirmSkill(null)
    setKwLoading(true)
    setKwError('')
    setKwOptions([])
    try {
      const res = await addKeywordWithAiApi(token, {
        keyword: skill,
        confirmedHasSkill: true,
        resumeText,
        jobText,
        jobTitle
      })
      const opts = res.options || []
      setKwOptions(opts)
      const drafts: Record<string, string> = {}
      opts.forEach((o) => { drafts[o.id] = o.line })
      setKwDrafts(drafts)
    } catch (err) {
      setKwError(err instanceof Error ? err.message : 'Failed to generate keyword options.')
    } finally {
      setKwLoading(false)
    }
  }

  const handleInsertOption = (opt: KeywordLineOption) => {
    const line = (kwDrafts[opt.id] ?? opt.line).trim()
    if (!line || !kwActiveSkill) return
    if (onInsertKeywordLine) {
      onInsertKeywordLine(opt.section, line, kwActiveSkill)
    } else {
      setResumeText((prev) => `${prev.trim()}\n${opt.section === 'skills' ? line : `• ${line}`}`)
      onAddSkill?.(kwActiveSkill)
    }
    setKwOptions([])
    setKwActiveSkill(null)
    onRecalculate?.()
  }

  // Parse structured resume model from raw text
  const parsedDoc = useMemo(() => {
    return parseResumeDocument(resumeText)
  }, [resumeText])

  // Use server-supplied audit issues (Free tier receives top 2 only; server redacts the rest)
  const auditIssues: ResumeAuditIssue[] = useMemo(() => {
    return matchResult.auditIssues || []
  }, [matchResult])

  // Use server-supplied highlight tokens (Free tier receives [] from server)
  const highlightTokens: HighlightToken[] = useMemo(() => {
    if (!isPremium && !matchResult.isPremium) {
      return []
    }
    return matchResult.highlightTokens || []
  }, [matchResult, isPremium])

  // Filtered tokens
  const activeTokens = useMemo(() => {
    if (hlFilter === 'all') return highlightTokens
    return highlightTokens.filter(t => t.type === hlFilter)
  }, [highlightTokens, hlFilter])

  // Token map for fast replacement
  const tokenMap = useMemo(() => {
    const map = new Map<string, HighlightToken>()
    const sorted = [...activeTokens].sort((a, b) => b.text.length - a.text.length)
    sorted.forEach(t => {
      const lower = t.text.toLowerCase()
      if (!map.has(lower)) map.set(lower, t)
    })
    return map
  }, [activeTokens])

  const highlightRegex = useMemo(() => {
    const words = Array.from(tokenMap.keys())
    if (words.length === 0) return null
    const escaped = words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    return new RegExp(`(\\b(?:${escaped.join('|')})\\b)`, 'gi')
  }, [tokenMap])

  // Replace token helper
  const handleReplaceToken = (oldWord: string, newWord: string) => {
    const rx = new RegExp(`\\b${oldWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
    setResumeText(prev => prev.replace(rx, newWord))
    setActivePopover(null)
  }

  // Token counts
  const matchedCount = highlightTokens.filter(t => t.type === 'matched').length
  const metricCount = highlightTokens.filter(t => t.type === 'metric').length
  const weakCount = highlightTokens.filter(t => t.type === 'weak_verb').length
  const clicheCount = highlightTokens.filter(t => t.type === 'cliche').length

  // Unified score & sub-scores (Keywords 40%, Impact 25%, Action Verbs 20%, Format 15%)
  const score = matchResult.matchScore
  const contentScore = matchResult.subScores?.impact ?? matchResult.impactScore ?? (metricCount > 0 ? 76 : 15)
  const keywordsSubScore = matchResult.subScores?.keywords ?? score
  const formatScore = matchResult.subScores?.format ?? matchResult.formatScore ?? matchResult.brevityScore ?? 60
  const arcColor = score >= 75 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444'

  // Highlight Text Helper for formatted parts
  const renderHighlightedString = (text: string, prefixId: string) => {
    if (!highlightRegex || !text) return text

    const parts = text.split(highlightRegex)
    return parts.map((part, idx) => {
      const lower = part.toLowerCase()
      const token = tokenMap.get(lower)
      const elementId = `${prefixId}-${idx}`

      if (token) {
        const isPopoverOpen = activePopover?.id === elementId
        return (
          <mark
            key={idx}
            className={`ats-hl-mark ${token.type}`}
            onClick={(e) => {
              e.stopPropagation()
              setActivePopover(isPopoverOpen ? null : { token, id: elementId })
            }}
            title={token.note}
          >
            {part}
            {isPopoverOpen && (
              <div
                className="enhancv-popover-card"
                onClick={(e) => e.stopPropagation()}
              >
                <span className={`enhancv-popover-badge ${token.type}`}>
                  {token.type.replace('_', ' ')}
                </span>
                <p className="enhancv-popover-text">{token.note}</p>

                {token.type === 'weak_verb' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                      1-CLICK POWER REPLACEMENTS:
                    </span>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {['Architected', 'Spearheaded', 'Engineered', 'Streamlined'].map(verb => (
                        <button
                          key={verb}
                          type="button"
                          className="enhancv-popover-fix-btn"
                          onClick={() => handleReplaceToken(part, verb)}
                        >
                          → {verb}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {token.type === 'matched' && (
                  <div style={{ fontSize: '0.70rem', color: 'var(--safe)' }}>
                    ✓ Key skill required by employer job description.
                  </div>
                )}
              </div>
            )}
          </mark>
        )
      }
      return <span key={idx}>{part}</span>
    })
  }

  if (!resumeText || !resumeText.trim()) {
    return (
      <div className="ats-card" style={{ textAlign: 'center', padding: '40px 24px', maxWidth: '640px', margin: '0 auto' }}>
        <h3 style={{ margin: '0 0 8px', color: 'var(--text-main)' }}>No Resume Loaded</h3>
        <p style={{ margin: '0 0 16px', fontSize: '13px', color: 'var(--text-muted)' }}>
          Paste or upload your resume in the ATS Matcher tab first to inspect highlights and diagnostics.
        </p>
      </div>
    )
  }

  return (
    <div className="enhancv-screen-grid animate-fade-in" onClick={() => setActivePopover(null)}>
      {/* ── LEFT COLUMN: Speedometer Floating Scorecard (media_1790924635626.png reference) ── */}
      <div className="scorecard-sidebar-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px' }}>
          <h3 className="scorecard-header-title" style={{ margin: 0 }}>ATS Score</h3>
          <span style={{ fontSize: '24px', fontWeight: 800, color: arcColor, letterSpacing: '-0.02em', lineHeight: 1 }}>
            {score}<span style={{ fontSize: '12px', color: 'var(--text-subtle)', fontWeight: 600 }}>/100</span>
          </span>
        </div>

        <div style={{ height: '5px', width: '100%', background: 'rgba(148, 163, 184, 0.16)', borderRadius: '999px', overflow: 'hidden', marginBottom: '12px' }}>
          <div style={{ height: '100%', width: `${Math.max(4, Math.min(100, score))}%`, background: arcColor, borderRadius: '999px', transition: 'width 0.5s ease' }} />
        </div>

        {/* Action Button */}
        <button
          type="button"
          className="scorecard-action-btn"
          onClick={() => {
            if (onRecalculate) onRecalculate()
          }}
        >
          <span>↻ Re-evaluate Score</span>
        </button>

        {/* Category Navigation Sections */}
        <div className="scorecard-nav-section">
          {/* Section 1: Content & Impact */}
          <div
            className="scorecard-cat-header"
            onClick={() => setActiveCategoryTab('content')}
          >
            <span className="scorecard-cat-title">
              <span>CONTENT</span>
            </span>
            <span className={`scorecard-cat-pct-badge ${contentScore >= 75 ? 'good' : ''}`}>
              {contentScore}%
            </span>
          </div>

          <div className="scorecard-items-list">
            <div
              className={`scorecard-item-row ${activeCategoryTab === 'content' ? 'active' : ''}`}
              onClick={() => {
                setActiveCategoryTab('content')
                setHlFilter('metric')
              }}
            >
              <span>Quantifying Impact</span>
              <span className={`scorecard-item-status ${metricCount > 0 ? 'pass' : 'action'}`}>
                {metricCount > 0 ? `${metricCount} detected` : 'Action'}
              </span>
            </div>

            <div
              className={`scorecard-item-row ${activeCategoryTab === 'content' ? 'active' : ''}`}
              onClick={() => {
                setActiveCategoryTab('content')
                setHlFilter('weak_verb')
              }}
            >
              <span>Action Verbs</span>
              <span className={`scorecard-item-status ${weakCount === 0 ? 'pass' : 'action'}`}>
                {weakCount === 0 ? 'Passed' : `${weakCount} weak`}
              </span>
            </div>

            <div
              className={`scorecard-item-row ${activeCategoryTab === 'content' ? 'active' : ''}`}
              onClick={() => setActiveCategoryTab('content')}
            >
              <span>Repetition &amp; Buzzwords</span>
              <span className={`scorecard-item-status ${clicheCount === 0 ? 'pass' : 'action'}`}>
                {clicheCount === 0 ? 'Passed' : `${clicheCount} flagged`}
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: ATS Keywords */}
        <div className="scorecard-nav-section">
          <div
            className="scorecard-cat-header"
            onClick={() => setActiveCategoryTab('keywords')}
          >
            <span className="scorecard-cat-title">
              <span>ATS KEYWORDS</span>
            </span>
            <span className={`scorecard-cat-pct-badge ${keywordsSubScore >= 75 ? 'good' : ''}`}>
              {keywordsSubScore}%
            </span>
          </div>

          <div className="scorecard-items-list">
            <div
              className={`scorecard-item-row ${activeCategoryTab === 'keywords' ? 'active' : ''}`}
              onClick={() => {
                setActiveCategoryTab('keywords')
                setHlFilter('matched')
              }}
            >
              <span>Required Skills Alignment</span>
              <span
                className={`scorecard-item-status ${
                  matchResult.stats.totalMatchedSkills === 0
                    ? 'action'
                    : matchResult.stats.totalMatchedSkills < matchResult.stats.totalJdSkillsRequired
                    ? 'action'
                    : 'pass'
                }`}
                style={matchResult.stats.totalMatchedSkills === 0 ? { color: 'var(--danger)' } : undefined}
              >
                {matchResult.stats.totalMatchedSkills}/{matchResult.stats.totalJdSkillsRequired}
              </span>
            </div>

            <div
              className={`scorecard-item-row ${activeCategoryTab === 'keywords' ? 'active' : ''}`}
              onClick={() => setActiveCategoryTab('keywords')}
            >
              <span>Missing Core Keywords</span>
              {(() => {
                const missingCount = Math.max(matchResult.missingSkills.length, matchResult.lockedMissingSkillCount || 0)
                return (
                  <span
                    className={`scorecard-item-status ${missingCount === 0 ? 'pass' : 'action'}`}
                    style={missingCount > 0 ? { color: 'var(--danger)' } : undefined}
                  >
                    {missingCount === 0 ? 'None' : `${missingCount} missing`}
                  </span>
                )
              })()}
            </div>
          </div>
        </div>

        {/* Section 3: Format & Readability */}
        <div className="scorecard-nav-section">
          <div
            className="scorecard-cat-header"
            onClick={() => setActiveCategoryTab('format')}
          >
            <span className="scorecard-cat-title">
              <span>FORMAT &amp; READABILITY</span>
            </span>
            <span className="scorecard-cat-pct-badge good">
              {formatScore}%
            </span>
          </div>

          <div className="scorecard-items-list">
            <div className="scorecard-item-row">
              <span>Contact Header</span>
              <span className="scorecard-item-status pass">
                {parsedDoc.contact.email ? 'Passed' : 'Missing'}
              </span>
            </div>

            <div className="scorecard-item-row">
              <span>Optimal 1-Page Length</span>
              <span className="scorecard-item-status pass">
                {matchResult.stats.wordCountResume}w
              </span>
            </div>
          </div>
        </div>

        {/* Section 4: ATS Readability Estimate */}
        <div className="scorecard-nav-section">
          <div
            className="scorecard-cat-header"
            onClick={() => setRightViewMode('multi_ats')}
          >
            <span className="scorecard-cat-title">
              <span>ATS READABILITY</span>
            </span>
            <span className="scorecard-cat-pct-badge good">
              6 CHECKS
            </span>
          </div>

          <div className="scorecard-items-list">
            <div
              className={`scorecard-item-row ${rightViewMode === 'multi_ats' ? 'active' : ''}`}
              onClick={() => setRightViewMode('multi_ats')}
            >
              <span>Parseability &amp; Structure</span>
              <span className="scorecard-item-status pass">Estimate</span>
            </div>
          </div>
        </div>

        {onSwitchToBuilder && (
          <button
            type="button"
            className="btn-primary"
            onClick={onSwitchToBuilder}
            style={{ fontSize: '0.76rem', padding: '8px 10px', marginTop: '6px', width: '100%' }}
          >
            Improve in Resume Builder →
          </button>
        )}
      </div>

      {/* ── RIGHT COLUMN: Header Bar & Formatted Resume Document ── */}
      <div className="enhancv-right-viewport">
        {/* Banner with View Tabs and Highlight Filters */}
        <div className="enhancv-header-banner">
          <div className="enhancv-header-left">
            <div className="enhancv-category-icon">✦</div>
            <div>
              <h3>
                {rightViewMode === 'formatted'
                  ? 'Your Formatted Resume Document'
                  : rightViewMode === 'multi_ats'
                  ? 'ATS Readability Estimate'
                  : rightViewMode === 'audit_cards'
                  ? 'ATS Diagnostic & Actionable Checks'
                  : 'Raw Resume Text Editor'}
              </h3>
              <span style={{ fontSize: '0.70rem', color: 'var(--text-muted)' }}>
                {rightViewMode === 'multi_ats'
                  ? 'Documented formatting, keyword, impact & readability checks'
                  : `${auditIssues.length} check items • Real visual layout with live highlights`}
              </span>
            </div>
          </div>

          {/* View Mode Tabs */}
          <div className="enhancv-sheet-tabs">
            {resumeFileUrl && (
              <button
                type="button"
                className={`enhancv-sheet-tab-btn ${rightViewMode === 'original_pdf' ? 'active' : ''}`}
                onClick={() => setRightViewMode('original_pdf')}
              >
                📑 Original PDF File
              </button>
            )}
            <button
              type="button"
              className={`enhancv-sheet-tab-btn ${rightViewMode === 'formatted' ? 'active' : ''}`}
              onClick={() => setRightViewMode('formatted')}
            >
              📄 Formatted Resume Sheet
            </button>
            <button
              type="button"
              className={`enhancv-sheet-tab-btn ${rightViewMode === 'multi_ats' ? 'active' : ''}`}
              onClick={() => setRightViewMode('multi_ats')}
            >
              📊 ATS Readability Estimate
            </button>
            <button
              type="button"
              className={`enhancv-sheet-tab-btn ${rightViewMode === 'audit_cards' ? 'active' : ''}`}
              onClick={() => setRightViewMode('audit_cards')}
            >
              📋 Diagnostic Checks
            </button>
            <button
              type="button"
              className={`enhancv-sheet-tab-btn ${rightViewMode === 'raw_text' ? 'active' : ''}`}
              onClick={() => setRightViewMode('raw_text')}
            >
              📝 Text Editor
            </button>
          </div>
        </div>

        {/* Locked Line-by-Line Improvement Preview (Free Tier) */}
        {rightViewMode === 'formatted' && !isPremium && !matchResult.isPremium && (
          <div className="enhancv-hl-control-bar" style={{ marginTop: '-4px', flexDirection: 'column', alignItems: 'stretch', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-main)', fontWeight: 600 }}>
                🔒 Line-by-Line Highlights &amp; Improvement Fixes{matchResult.lockedHighlightCount ? ` (${matchResult.lockedHighlightCount} markers)` : ''} are Locked
              </span>
              {onUnlockFullReview && (
                <button type="button" className="btn-primary" style={{ height: '30px', fontSize: '12px' }} onClick={onUnlockFullReview}>
                  Unlock Full Review ₹99
                </button>
              )}
            </div>
            <div aria-hidden="true" style={{ filter: 'blur(4.5px)', userSelect: 'none', pointerEvents: 'none', fontSize: '12px', color: 'var(--text-muted)', background: 'var(--bg-subtle)', padding: '8px 10px', borderRadius: '6px' }}>
              • Improve weak verb in Experience #2 → Replace with &ldquo;Engineered&rdquo; or &ldquo;Spearheaded&rdquo; + add measurable % impact.<br />
              • Remove overused buzzword in Summary → Replace with concrete years &amp; scale metrics.
            </div>
          </div>
        )}

        {/* Feature 2: Missing Keywords with "Add with AI" */}
        {rightViewMode === 'formatted' && (isPremium || matchResult.isPremium) && matchResult.missingSkills.length > 0 && (
          <div className="enhancv-hl-control-bar" style={{ marginTop: '-4px', flexDirection: 'column', alignItems: 'stretch', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>
                Missing Keywords ({matchResult.missingSkills.length}) — Click &ldquo;Add with AI&rdquo; to insert honestly
              </span>
              {onSwitchToBuilder && (
                <button type="button" className="btn-secondary" style={{ height: '26px', fontSize: '11.5px', padding: '0 10px' }} onClick={onSwitchToBuilder}>
                  Improve in Resume Builder →
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {matchResult.missingSkills.map((skill) => (
                <div
                  key={skill}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '3px 8px',
                    borderRadius: '999px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '11.5px'
                  }}
                >
                  <span style={{ color: 'var(--text-main)' }}>{skill}</span>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ height: '20px', fontSize: '10.5px', padding: '0 7px' }}
                    onClick={() => {
                      setConfirmSkill(skill)
                      setKwActiveSkill(null)
                      setKwOptions([])
                      setKwError('')
                    }}
                  >
                    + Add with AI
                  </button>
                </div>
              ))}
            </div>

            {confirmSkill && (
              <div style={{ background: 'var(--bg-subtle)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: '8px', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '12px', color: 'var(--text-main)' }}>
                  Confirm you actually have experience with <strong>{confirmSkill}</strong> before adding it to your resume:
                </span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" className="btn-primary" style={{ height: '28px', fontSize: '11.5px' }} onClick={() => handleGenerateKeywordLines(confirmSkill)}>
                    Yes, Generate Options
                  </button>
                  <button type="button" className="btn-ghost" style={{ height: '28px', fontSize: '11.5px' }} onClick={() => setConfirmSkill(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {kwLoading && (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '8px 10px', background: 'var(--bg-subtle)', borderRadius: '6px' }}>
                Generating 2–3 tailored options for <strong>{kwActiveSkill}</strong>...
              </div>
            )}

            {kwError && (
              <div style={{ fontSize: '12px', color: 'var(--danger)', padding: '8px 10px', background: 'rgba(239,68,68,0.08)', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{kwError}</span>
                {kwActiveSkill && (
                  <button type="button" className="btn-secondary" style={{ height: '24px', fontSize: '11px' }} onClick={() => handleGenerateKeywordLines(kwActiveSkill)}>
                    Retry
                  </button>
                )}
              </div>
            )}

            {!kwLoading && kwOptions.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {kwOptions.map((opt) => (
                  <div key={opt.id} style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', color: '#38bdf8' }}>
                        Target Section: {opt.section}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>{opt.reason}</span>
                    </div>
                    <textarea
                      rows={2}
                      value={kwDrafts[opt.id] ?? opt.line}
                      onChange={(e) => setKwDrafts((prev) => ({ ...prev, [opt.id]: e.target.value }))}
                      style={{ width: '100%', fontSize: '12px' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button type="button" className="btn-primary" style={{ height: '26px', fontSize: '11.5px', padding: '0 10px' }} onClick={() => handleInsertOption(opt)}>
                        Insert into {opt.section}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {(rightViewMode === 'formatted' || rightViewMode === 'original_pdf') && (isPremium || matchResult.isPremium) && (
          <div className="enhancv-hl-control-bar" style={{ marginTop: '-4px' }}>
            <div className="enhancv-hl-filters">
              <button
                type="button"
                className={`enhancv-hl-btn ${hlFilter === 'all' ? 'active' : ''}`}
                onClick={() => setHlFilter('all')}
              >
                All Highlights ({highlightTokens.length})
              </button>
              <button
                type="button"
                className={`enhancv-hl-btn ${hlFilter === 'matched' ? 'active' : ''}`}
                onClick={() => setHlFilter('matched')}
              >
                <span className="enhancv-hl-dot matched" /> Matched Keywords ({matchedCount})
              </button>
              <button
                type="button"
                className={`enhancv-hl-btn ${hlFilter === 'metric' ? 'active' : ''}`}
                onClick={() => setHlFilter('metric')}
              >
                <span className="enhancv-hl-dot metric" /> Metrics ({metricCount})
              </button>
              <button
                type="button"
                className={`enhancv-hl-btn ${hlFilter === 'weak_verb' ? 'active' : ''}`}
                onClick={() => setHlFilter('weak_verb')}
              >
                <span className="enhancv-hl-dot weak" /> Weak Verbs ({weakCount})
              </button>
            </div>

            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
              Click any highlighted keyword on your resume for 1-click fixes
            </span>
          </div>
        )}

        {/* ── VIEW 0: EXACT UPLOADED PDF FILE WITH HIGHLIGHTS & DIRECT EDIT ── */}
        {rightViewMode === 'original_pdf' && resumeFileUrl && (
          <InteractivePdfViewer
            fileUrl={resumeFileUrl}
            fileName={resumeFileName}
            highlightRegex={highlightRegex}
            tokenMap={tokenMap}
            resumeText={resumeText}
            onReplaceText={(oldText, newText) => {
              let updated = resumeText
              if (resumeText.includes(oldText)) {
                updated = resumeText.replace(oldText, newText)
              } else {
                const escaped = oldText.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
                const rx = new RegExp(escaped, 'i')
                updated = rx.test(resumeText)
                  ? resumeText.replace(rx, newText)
                  : `${resumeText.trim()}\n${newText}`
              }
              setResumeText(updated)
              return updated
            }}
            onRecalculate={onRecalculate}
          />
        )}

        {/* ── VIEW 1: AUTHENTIC FORMATTED RESUME SHEET ── */}
        {rightViewMode === 'formatted' && (
          <div className="formatted-resume-sheet" id="interactive-resume-sheet">
            {/* Header: Candidate Name, Title, Contact */}
            <div className="resdoc-header">
              <h1 className="resdoc-name">{parsedDoc.contact.name}</h1>
              {parsedDoc.contact.title && (
                <div className="resdoc-role">{parsedDoc.contact.title}</div>
              )}
              <div className="resdoc-contacts-row">
                {parsedDoc.contact.email && (
                  <span className="resdoc-contact-chip">
                    ✉ {parsedDoc.contact.email}
                  </span>
                )}
                {parsedDoc.contact.phone && (
                  <span className="resdoc-contact-chip">
                    📞 {parsedDoc.contact.phone}
                  </span>
                )}
                {parsedDoc.contact.links.map((link, idx) => (
                  <span key={idx} className="resdoc-contact-chip">
                    🔗 {link}
                  </span>
                ))}
              </div>
            </div>

            {/* 1. Professional Summary Section */}
            {parsedDoc.summary && (
              <div className="resdoc-section">
                <div className="resdoc-section-title">
                  <span>Professional Summary</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>
                    Profile Pitch
                  </span>
                </div>
                <p className="resdoc-paragraph">
                  {renderHighlightedString(parsedDoc.summary, 'sum')}
                </p>
              </div>
            )}

            {/* 2. Technical Skills Section (Categorized) */}
            {(parsedDoc.skillsCategories.length > 0 || parsedDoc.allSkills.length > 0) && (
              <div className="resdoc-section">
                <div className="resdoc-section-title">
                  <span>Technical Skills &amp; Competencies</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>
                    {parsedDoc.allSkills.length} Skills Listed
                  </span>
                </div>

                <div className="resdoc-skills-grid">
                  {parsedDoc.skillsCategories.length > 0 ? (
                    parsedDoc.skillsCategories.map((cat, cIdx) => (
                      <div key={cIdx} className="resdoc-skill-row">
                        <span className="resdoc-skill-cat-lbl">{cat.category}:</span>
                        <div className="resdoc-skill-pills">
                          {cat.skills.map((skill, sIdx) => {
                            const isMatched = matchResult.matchedSkills.some(
                              ms => ms.toLowerCase() === skill.toLowerCase()
                            )
                            return (
                              <span
                                key={sIdx}
                                className={`resdoc-skill-pill ${isMatched ? 'matched' : ''}`}
                                title={isMatched ? '✓ Matched Job Keyword' : skill}
                              >
                                {isMatched ? '✓ ' : ''}{skill}
                              </span>
                            )
                          })}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="resdoc-skill-pills">
                      {parsedDoc.allSkills.map((skill, sIdx) => {
                        const isMatched = matchResult.matchedSkills.some(
                          ms => ms.toLowerCase() === skill.toLowerCase()
                        )
                        return (
                          <span
                            key={sIdx}
                            className={`resdoc-skill-pill ${isMatched ? 'matched' : ''}`}
                          >
                            {isMatched ? '✓ ' : ''}{skill}
                          </span>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. Projects & Work Experience (With indented bullet points) */}
            {parsedDoc.experience.length > 0 && (
              <div className="resdoc-section">
                <div className="resdoc-section-title">
                  <span>Projects &amp; Work Experience</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>
                    Measurable Impact
                  </span>
                </div>

                {parsedDoc.experience
                  .filter(item => (item.title && item.title !== 'Professional Role') || item.bullets.length > 0)
                  .map((item, eIdx) => (
                  <div key={eIdx} className="resdoc-item">
                    {(item.title && item.title !== 'Professional Role') && (
                      <div className="resdoc-item-header">
                        <span className="resdoc-item-title">{item.title}</span>
                        {item.date && item.date !== 'Recent' && <span className="resdoc-item-date">{item.date}</span>}
                      </div>
                    )}
                    {(item.company || item.location) && (
                      <div className="resdoc-item-subtitle">
                        {[item.company, item.location].filter(Boolean).join(' • ')}
                      </div>
                    )}

                    {item.bullets.length > 0 && (
                      <ul className="resdoc-bullets">
                        {item.bullets.map((bullet, bIdx) => (
                          <li key={bIdx}>
                            {renderHighlightedString(bullet.replace(/^[•\-*]\s*/, ''), `exp-${eIdx}-${bIdx}`)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* 4. Education Section */}
            {parsedDoc.education.length > 0 && (
              <div className="resdoc-section">
                <div className="resdoc-section-title">
                  <span>Education</span>
                </div>
                {parsedDoc.education.map((edu, edIdx) => (
                  <div key={edIdx} className="resdoc-item">
                    <div className="resdoc-item-header">
                      <span className="resdoc-item-title">{edu.degree}</span>
                      {edu.year && <span className="resdoc-item-date">{edu.year}</span>}
                    </div>
                    {edu.institution && (
                      <div className="resdoc-item-subtitle">{edu.institution}</div>
                    )}
                    {edu.details && (
                      <p className="resdoc-paragraph">{edu.details}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── VIEW 2: MULTI-ATS ENGINE SIMULATION ── */}
        {rightViewMode === 'multi_ats' && (
          <MultiAtsSimulator
            overallScore={matchResult.matchScore}
            matchedSkillsCount={matchResult.stats.totalMatchedSkills}
            totalSkillsCount={matchResult.stats.totalJdSkillsRequired}
            hasMetrics={metricCount > 0}
            hasLinks={parsedDoc.contact.links.length > 0}
            wordCount={matchResult.stats.wordCountResume}
            weakVerbsCount={weakCount}
          />
        )}

        {/* ── VIEW 3: ACTIONABLE DIAGNOSTIC CHECKS ── */}
        {rightViewMode === 'audit_cards' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {auditIssues.map((issue) => (
              <div key={issue.id} className={`enhancv-issue-card ${issue.type} animate-fade-in`}>
                <div className="enhancv-issue-top">
                  <div className="enhancv-issue-meta">
                    <span className={`enhancv-sev-pill ${issue.type}`}>
                      {issue.type === 'critical' ? 'Action Required' : issue.type === 'warning' ? 'Recommended Fix' : 'Passed'}
                    </span>
                    {issue.targetSection && (
                      <span className="enhancv-section-tag">{issue.targetSection}</span>
                    )}
                  </div>
                  {issue.type === 'good' ? (
                    <IconCheckCircle size={16} color="#10b981" />
                  ) : (
                    <IconAlertTriangle size={16} color={issue.type === 'critical' ? '#ef4444' : '#f59e0b'} />
                  )}
                </div>

                <h4 className="enhancv-issue-title">{issue.title}</h4>
                <p className="enhancv-issue-desc">{issue.description}</p>

                {issue.suggestion && (
                  <div className="enhancv-issue-suggestion">
                    <span className="enhancv-sugg-lbl">Prescribed Change:</span>
                    <p className="enhancv-sugg-text">{issue.suggestion}</p>
                  </div>
                )}

                {issue.tokens && issue.tokens.length > 0 && (
                  <div className="enhancv-issue-tokens">
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Identified:</span>
                    {issue.tokens.map((tok, i) => (
                      <span key={i} className="enhancv-token-pill">{tok}</span>
                    ))}
                  </div>
                )}

                {issue.id === 'missing-keywords' && onAddSkill && matchResult.missingSkills.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                    {matchResult.missingSkills.slice(0, 4).map(skill => (
                      <button
                        key={skill}
                        type="button"
                        className="btn-secondary"
                        style={{ height: '26px', fontSize: '11px', padding: '0 8px' }}
                        onClick={() => onAddSkill(skill)}
                      >
                        + {skill}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {!isPremium && !matchResult.isPremium && (matchResult.lockedIssueCount || 0) > 0 && (
              <div className="enhancv-issue-card" style={{ position: 'relative' }}>
                <div aria-hidden="true" style={{ filter: 'blur(5px)', userSelect: 'none', pointerEvents: 'none' }}>
                  <h4 className="enhancv-issue-title">Locked Line-by-Line Diagnostic Issue</h4>
                  <p className="enhancv-issue-desc">
                    Placeholder diagnostic feedback describing section-level improvements and missing keyword fixes.
                  </p>
                </div>
                <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    🔒 +{matchResult.lockedIssueCount} more issue(s) &amp; full line-by-line review locked
                  </span>
                  {onUnlockFullReview && (
                    <button type="button" className="btn-primary" style={{ height: '30px', fontSize: '12px' }} onClick={onUnlockFullReview}>
                      Unlock Full Review ₹99
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── VIEW 3: RAW TEXT EDITOR ── */}
        {rightViewMode === 'raw_text' && (
          <div className="ats-card">
            <label style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: '8px', display: 'block' }}>
              Direct Text Editor (Changes immediately update Formatted Resume &amp; ATS Score)
            </label>
            <textarea
              className="ats-textarea"
              rows={16}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              style={{ fontFamily: 'monospace', fontSize: '0.82rem', lineHeight: 1.55 }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
