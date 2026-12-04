import { useState, useRef, useEffect, useMemo } from 'react'
import type { ResumeBuilderData, ResumeMatchResult, TailorChangeItem, TailorSection, KeywordLineOption, HighlightToken } from '../types'
import {
  matchResumeWithJD,
  getPremiumStatus,
  exportResumeApi,
  enhanceBulletsApi,
  getSavedResumeApi,
  saveResumeApi,
  listSavedResumesApi,
  saveNamedResumeApi,
  deleteSavedResumeApi,
  tailorResumeApi,
  addKeywordWithAiApi,
  suggestLinesApi,
  type SavedResumeRecord
} from '../lib/api'
import { parseDocumentText } from '../lib/documentParser'
import { parseResumeDocument } from '../lib/resumeParser'
import { IconFileText, IconPrinter, IconUpload, IconCheckCircle, IconAlertTriangle } from './Icons'
import { EnhancvResumeViewer } from './EnhancvResumeViewer'
import { InteractivePdfViewer } from './InteractivePdfViewer'
import { MultiAtsSimulator } from './MultiAtsSimulator'
import { ResumeUpgradeModal } from './ResumeUpgradeModal'
import { TemplateGallery } from './TemplateGallery'
import { ResumeTemplateSheet } from './ResumeTemplateSheet'
import {
  RESUME_TEMPLATES,
  ACCENT_COLORS,
  type ResumeTier,
  type TemplateId,
  type PaperSize
} from '../lib/resumeEnhancer'
import { computeUnifiedResumeScore, builderDataToText, findPlaceholders } from '../lib/resumeScoring'
import { Field } from './ui/Field'
import { PageContainer } from './ui/PageContainer'
import { PageHeader } from './ui/PageHeader'
import { TypewriterText, StaggerContainer, StaggerItem } from './ui/MotionPrimitives'
import { motion, AnimatePresence } from 'motion/react'
import { useCyclingPlaceholder } from '../lib/useCyclingPlaceholder'

type ResumeSuiteProps = {
  token: string
  initialJdText?: string
  initialJobTitle?: string
  isPremium?: boolean
  onPremiumUnlocked?: () => void
  onBack?: () => void
}

const sampleResumeText = `Alex Mercer
Senior Full-Stack Engineer | Austin, TX
alex.mercer@email.com | (512) 555-0192 | linkedin.com/in/alexmercer | github.com/alexmercer

PROFESSIONAL SUMMARY
Results-driven Senior Full-Stack Engineer with 6+ years of experience architecting, scaling, and deploying distributed web applications and cloud APIs. Proven track record leading cross-functional engineering teams using TypeScript, React, Node.js, Python, PostgreSQL, Docker, and AWS to deliver high-availability microservices.

TECHNICAL SKILLS
Languages: JavaScript, TypeScript, Python, SQL, HTML5, CSS3
Frameworks & Libraries: React, Node.js, Express, Next.js, Redux, FastAPI
Databases & Tools: PostgreSQL, MongoDB, Redis, Docker, Kubernetes, AWS, Git, CI/CD, Microservices

EXPERIENCE
Senior Software Engineer | CloudTech Solutions (2022 - Present)
- Architected distributed microservices and scalable cloud APIs serving 1.2M daily active users using TypeScript, Node.js, PostgreSQL, and Redis.
- Reduced p95 API response latency by 38% and database query overhead by 44% through read-replica tuning and multi-layer caching strategies.
- Led a team of 5 engineers in migrating legacy monolithic workloads to containerized Docker and Kubernetes clusters on AWS EKS, cutting deployment time by 60%.
- Implemented automated CI/CD pipelines with GitHub Actions, Jest integration suites, and canary rollouts, achieving 99.98% production uptime across 40+ releases.
- Collaborated with product managers and security architects to enforce OAuth2, JWT rotation, and SOC2 audit logging across customer-facing endpoints.

Software Engineer | Apex Digital (2019 - 2022)
- Engineered interactive customer-facing web applications and analytics dashboards using React, TypeScript, Redux, and Tailwind CSS for 180K+ monthly active users.
- Developed RESTful API endpoints in Node.js and Express connected to PostgreSQL and MongoDB databases with strict schema validation and rate limiting.
- Worked on legacy billing webhooks and helped with resolving high-priority production incidents during peak traffic events.
- Optimized frontend bundle splitting and lazy loading, improving Core Web Vitals LCP by 1.4 seconds and increasing conversion by 11%.

PROJECTS
Real-Time Threat Telemetry Pipeline | TypeScript, Python, FastAPI, PostgreSQL
- Built an event-driven ingestion service processing 15,000+ webhook payloads per minute with idempotent deduplication and dead-letter retry queues.
- Designed an executive observability dashboard with React and WebSockets to surface anomaly alerts in under 250ms.

EDUCATION
Bachelor of Science in Computer Science | University of Texas at Austin (2019)
Relevant Coursework: Distributed Systems, Database Internals, Cloud Computing, Algorithms`

const emptyBuilderData: ResumeBuilderData = {
  fullName: '',
  title: '',
  email: '',
  phone: '',
  location: '',
  website: '',
  summary: '',
  experience: [
    { company: '', role: '', startDate: '', endDate: '', duration: '', description: '' }
  ],
  education: [
    { institution: '', degree: '', year: '' }
  ],
  skills: [],
  projects: []
}

const sampleBuilderData: ResumeBuilderData = {
  fullName: 'Alex Mercer',
  title: 'Senior Full-Stack Engineer',
  email: 'alex.mercer@email.com',
  phone: '(512) 555-0192',
  location: 'Austin, TX',
  website: 'linkedin.com/in/alexmercer',
  summary: 'Results-driven software engineer with 6+ years of experience designing and deploying distributed full-stack web applications. Proficient in TypeScript, React, Node.js, Python, PostgreSQL, and Docker.',
  experience: [
    {
      company: 'CloudTech Solutions',
      role: 'Senior Software Engineer',
      startDate: '2022',
      endDate: 'Present',
      duration: '2022 - Present',
      description: 'Architected microservices serving 1.2M daily active users using TypeScript, Node.js, and Redis. Reduced API latency by 38%.'
    },
    {
      company: 'Apex Digital',
      role: 'Software Engineer',
      startDate: '2019',
      endDate: '2022',
      duration: '2019 - 2022',
      description: 'Built interactive customer-facing web applications in React and developed RESTful API endpoints in Node.js.'
    }
  ],
  education: [
    {
      institution: 'University of Texas at Austin',
      degree: 'B.S. in Computer Science',
      year: '2019'
    }
  ],
  skills: ['TypeScript', 'React', 'Node.js', 'Python', 'PostgreSQL', 'Docker', 'AWS', 'REST APIs', 'Git', 'Redis'],
  projects: [
    {
      name: 'JobVerify Cloud',
      tech: 'React, TypeScript, FastAPI',
      description: 'AI-driven employment threat intelligence platform with real-time NLP fraud classification.'
    }
  ]
}

const DRAFT_STORAGE_KEY = 'hireshield-resume-draft'

const readDraft = () => {
  try {
    const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export const ResumeSuite = ({ token, initialJdText = '', initialJobTitle = '', isPremium: externalIsPremium, onPremiumUnlocked, onBack }: ResumeSuiteProps) => {
  const initialDraft = readDraft()
  const [activeSubTab, setActiveSubTab] = useState<'matcher' | 'enhancv' | 'builder'>('matcher')
  const [subTabHistory, setSubTabHistory] = useState<Array<'matcher' | 'enhancv' | 'builder'>>(['matcher'])

  const navigateSubTab = (tab: 'matcher' | 'enhancv' | 'builder') => {
    if (tab !== activeSubTab) {
      setSubTabHistory(prev => [...prev, tab])
      setActiveSubTab(tab)
    }
  }

  // ATS Matcher State (restored from session draft if navigating back)
  const [resumeText, setResumeText] = useState<string>(() => initialDraft?.resumeText ?? '')
  const [jobText, setJobText] = useState<string>(() => initialDraft?.jobText || initialJdText || '')
  const [jobTitle, setJobTitle] = useState<string>(() => initialDraft?.jobTitle || initialJobTitle)
  const [targetCompany, setTargetCompany] = useState<string>(() => initialDraft?.targetCompany ?? '')
  const [addedSkills, setAddedSkills] = useState<string[]>([])
  const [matching, setMatching] = useState(false)
  const [matchResult, setMatchResult] = useState<ResumeMatchResult | null>(() => initialDraft?.matchResult ?? null)
  const [matcherError, setMatcherError] = useState('')

  // File Upload State for JD and Resume
  const [jdFileParsing, setJdFileParsing] = useState(false)
  const [jdFileName, setJdFileName] = useState<string | null>(null)
  const [resumeFileParsing, setResumeFileParsing] = useState(false)
  const [resumeFileName, setResumeFileName] = useState<string | null>(() => initialDraft?.resumeFileName ?? null)
  const [resumeFileUrl, setResumeFileUrl] = useState<string | null>(() => initialDraft?.resumeFileUrl ?? null)
  const [builderPreviewMode, setBuilderPreviewMode] = useState<'original_pdf' | 'template'>(() =>
    initialDraft?.resumeFileUrl ? 'original_pdf' : 'template'
  )
  const [uploadNotice, setUploadNotice] = useState<string>('')

  const jdFileInputRef = useRef<HTMLInputElement>(null)
  const resumeFileInputRef = useRef<HTMLInputElement>(null)

  const roleCycling = useCyclingPlaceholder([
    'e.g. Senior Full-Stack Engineer',
    'e.g. Lead Frontend Architect',
    'e.g. Cloud Operations Specialist',
    'e.g. Product Engineering Lead'
  ])

  const companyCycling = useCyclingPlaceholder([
    'e.g. Stripe, Google, Acme Corp',
    'e.g. CloudScale Technologies Inc.',
    'e.g. Linear Labs',
    'e.g. FinTech Innovations'
  ])

  const handleJdFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setJdFileParsing(true)
    setJdFileName(file.name)
    setUploadNotice('')
    try {
      const extracted = await parseDocumentText(file, token)
      if (extracted.trim()) {
        setJobText(extracted)
        const wordCount = extracted.split(/\s+/).filter(Boolean).length
        setUploadNotice(`✓ Successfully extracted ${wordCount} words from JD "${file.name}"`)
      } else {
        setUploadNotice(`Could not extract clean text from "${file.name}". Please paste text directly.`)
      }
    } catch (err) {
      setUploadNotice(err instanceof Error ? err.message : `Failed to parse file "${file.name}".`)
    } finally {
      setJdFileParsing(false)
      if (jdFileInputRef.current) jdFileInputRef.current.value = ''
    }
  }

  const handleResumeFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setResumeFileParsing(true)
    setResumeFileName(file.name)
    setUploadNotice('')

    // Preserve a persistent Data URL (for <=2MB PDFs) or Object URL so Resume Viewer keeps the exact original file
    const isPdf = file.type.includes('pdf') || file.name.toLowerCase().endsWith('.pdf')
    if (isPdf) {
      setBuilderPreviewMode('original_pdf')
      if (file.size <= 2 * 1024 * 1024) {
        const reader = new FileReader()
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setResumeFileUrl(prev => {
              if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev)
              return reader.result as string
            })
          }
        }
        reader.readAsDataURL(file)
      } else {
        setResumeFileUrl(prev => {
          if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev)
          return URL.createObjectURL(file)
        })
      }
    } else {
      setResumeFileUrl(prev => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev)
        return null
      })
    }

    try {
      const extracted = await parseDocumentText(file, token)
      if (extracted.trim()) {
        setResumeText(extracted)
        syncResumeTextToBuilder(extracted)
        const wordCount = extracted.split(/\s+/).filter(Boolean).length
        setUploadNotice(`✓ Successfully extracted ${wordCount} words from Resume "${file.name}"`)
      } else {
        setUploadNotice(`Could not extract clean text from "${file.name}". Please paste text directly.`)
      }
    } catch (err) {
      setUploadNotice(err instanceof Error ? err.message : `Failed to parse file "${file.name}".`)
    } finally {
      setResumeFileParsing(false)
      if (resumeFileInputRef.current) resumeFileInputRef.current.value = ''
    }
  }

  // Resume Builder State
  const [builderData, setBuilderData] = useState<ResumeBuilderData>(() => initialDraft?.builderData ?? emptyBuilderData)
  const [syncedBaselineData, setSyncedBaselineData] = useState<ResumeBuilderData | null>(
    () => initialDraft?.syncedBaselineData ?? initialDraft?.builderData ?? null
  )
  const [newSkillInput, setNewSkillInput] = useState('')
  const [builderSyncNotice, setBuilderSyncNotice] = useState<string>('')
  const [hasUnsavedWork, setHasUnsavedWork] = useState(false)

  useEffect(() => {
    try {
      const persistablePdfUrl = resumeFileUrl && resumeFileUrl.startsWith('data:') ? resumeFileUrl : null
      sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          resumeText,
          jobText,
          jobTitle,
          targetCompany,
          builderData,
          syncedBaselineData,
          matchResult,
          resumeFileName,
          resumeFileUrl: persistablePdfUrl
        })
      )
    } catch {}
    if (resumeText.trim() || builderData.fullName.trim() || builderData.experience.some(e => e.company || e.description)) {
      setHasUnsavedWork(true)
    }
  }, [resumeText, jobText, jobTitle, targetCompany, builderData, syncedBaselineData, matchResult, resumeFileName, resumeFileUrl])

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedWork) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [hasUnsavedWork])

  const builderTokenMap = useMemo(() => {
    const map = new Map<string, HighlightToken>()
    const tokens = matchResult?.highlightTokens || []
    const sorted = [...tokens].sort((a, b) => b.text.length - a.text.length)
    sorted.forEach(t => {
      const lower = t.text.toLowerCase()
      if (!map.has(lower)) map.set(lower, t)
    })
    return map
  }, [matchResult])

  const builderHighlightRegex = useMemo(() => {
    const words = Array.from(builderTokenMap.keys())
    if (words.length === 0) return null
    const escaped = words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    return new RegExp(`(\\b(?:${escaped.join('|')})\\b)`, 'gi')
  }, [builderTokenMap])

  const builderFieldReplacements = useMemo(() => {
    if (!syncedBaselineData) return []
    const pairs: Array<{ from: string; to: string }> = []
    const addPair = (from?: string, to?: string) => {
      const f = (from || '').trim()
      const t = (to || '').trim()
      if (f && t !== f) pairs.push({ from: f, to: t })
    }
    addPair(syncedBaselineData.fullName, builderData.fullName)
    addPair(syncedBaselineData.title, builderData.title)
    addPair(syncedBaselineData.email, builderData.email)
    addPair(syncedBaselineData.phone, builderData.phone)
    addPair(syncedBaselineData.location, builderData.location)
    addPair(syncedBaselineData.website, builderData.website)
    addPair(syncedBaselineData.summary, builderData.summary)

    syncedBaselineData.experience.forEach((orig, i) => {
      const cur = builderData.experience[i]
      if (!cur) return
      addPair(orig.company, cur.company)
      addPair(orig.role, cur.role)
      addPair(orig.startDate, cur.startDate)
      addPair(orig.endDate, cur.endDate)
      addPair(orig.description, cur.description)
    })

    syncedBaselineData.education.forEach((orig, i) => {
      const cur = builderData.education[i]
      if (!cur) return
      addPair(orig.institution, cur.institution)
      addPair(orig.degree, cur.degree)
      addPair(orig.year, cur.year)
    })

    ;(syncedBaselineData.projects || []).forEach((orig, i) => {
      const cur = (builderData.projects || [])[i]
      if (!cur) return
      addPair(orig.name, cur.name)
      addPair(orig.tech, cur.tech)
      addPair(orig.description, cur.description)
    })

    return pairs
  }, [syncedBaselineData, builderData])

  const handleGlobalBack = () => {
    if (subTabHistory.length > 1) {
      const next = subTabHistory.slice(0, -1)
      setSubTabHistory(next)
      setActiveSubTab(next[next.length - 1])
      return
    }
    if (hasUnsavedWork) {
      const ok = window.confirm('You have unsaved resume edits. Leave this page? (Your draft will be kept for this session.)')
      if (!ok) return
    }
    if (onBack) onBack()
  }
  const [collapsedSections, setCollapsedSections] = useState<{
    personal: boolean
    skills: boolean
    experience: boolean
    education: boolean
  }>({
    personal: false,
    skills: false,
    experience: false,
    education: false
  })

  const toggleSection = (key: 'personal' | 'skills' | 'experience' | 'education') => {
    setCollapsedSections(prev => ({ ...prev, [key]: !prev[key] }))
  }

  // Sync candidate's parsed resume content into the Resume Builder
  const buildSyncedDataFromText = (raw: string, prev: ResumeBuilderData): ResumeBuilderData => {
    const parsed = parseResumeDocument(raw)
    const updatedSkills = parsed.allSkills

    const updatedExp = parsed.experience.length > 0
      ? parsed.experience
          .filter(e => e.title || e.company || e.bullets.length > 0)
          .map(e => ({
            company: e.company || '',
            location: e.location || '',
            role: e.title || '',
            startDate: e.startDate || '',
            endDate: e.endDate || '',
            duration: e.date || [e.startDate, e.endDate].filter(Boolean).join(' - '),
            description: e.bullets.length > 0 ? e.bullets.map(b => `• ${b}`).join('\n') : (e.subtitle || '')
          }))
      : [{ company: '', location: '', role: '', startDate: '', endDate: '', duration: '', description: '' }]

    const updatedEdu = parsed.education.length > 0
      ? parsed.education
          .filter(ed => ed.institution || ed.degree)
          .map(ed => ({
            institution: ed.institution || '',
            degree: ed.degree || '',
            year: ed.year || ''
          }))
      : [{ institution: '', degree: '', year: '' }]

    return {
      fullName: parsed.contact.name || '',
      title: parsed.contact.title || '',
      email: parsed.contact.email || '',
      phone: parsed.contact.phone || '',
      location: parsed.contact.location || '',
      website: parsed.contact.links[0] || '',
      summary: parsed.summary || '',
      skills: updatedSkills,
      experience: updatedExp,
      education: updatedEdu,
      projects: prev.projects,
      achievements: prev.achievements || []
    }
  }

  const [baselineBuilderScore, setBaselineBuilderScore] = useState<number | null>(null)
  const [showImprovementPanel, setShowImprovementPanel] = useState(false)
  const [builderKwConfirm, setBuilderKwConfirm] = useState<string | null>(null)
  const [builderKwLoading, setBuilderKwLoading] = useState(false)
  const [builderKwError, setBuilderKwError] = useState('')
  const [builderKwOptions, setBuilderKwOptions] = useState<KeywordLineOption[]>([])
  const [builderKwDrafts, setBuilderKwDrafts] = useState<Record<string, string>>({})
  const [builderKwActive, setBuilderKwActive] = useState<string | null>(null)

  const syncResumeTextToBuilder = (sourceText?: string) => {
    const raw = (sourceText !== undefined ? sourceText : resumeText).trim()
    if (!raw) return
    const nextData = buildSyncedDataFromText(raw, builderData)
    setBuilderData(nextData)
    setSyncedBaselineData(JSON.parse(JSON.stringify(nextData)))
    setBuilderSyncNotice('✓ Successfully synchronized content from your parsed resume into the Resume Maker!')
    setTimeout(() => setBuilderSyncNotice(''), 4500)
  }

  // ── Feature 3: Suggest lines while building from scratch ──
  const [suggestTarget, setSuggestTarget] = useState<{ section: 'summary' | 'experience' | 'projects' | 'skills' | 'achievements'; index?: number } | null>(null)
  const [suggestLoading, setSuggestLoading] = useState(false)
  const [suggestError, setSuggestError] = useState('')
  const [suggestQuestions, setSuggestQuestions] = useState<string[]>([])
  const [suggestAnswers, setSuggestAnswers] = useState('')
  const [suggestOptions, setSuggestOptions] = useState<string[]>([])

  const handleRequestSuggestLines = async (
    section: 'summary' | 'experience' | 'projects' | 'skills' | 'achievements',
    currentText: string,
    context = '',
    index?: number,
    answersOverride = ''
  ) => {
    setSuggestTarget({ section, index })
    setSuggestLoading(true)
    setSuggestError('')
    setSuggestOptions([])
    if (!answersOverride) setSuggestQuestions([])
    try {
      const res = await suggestLinesApi(token, {
        section,
        targetRole: jobTitle || builderData.title,
        currentText,
        context,
        answers: answersOverride || undefined
      })
      if (res.needsInfo && res.questions && res.questions.length > 0) {
        setSuggestQuestions(res.questions)
      } else {
        setSuggestQuestions([])
        setSuggestOptions(res.options || [])
      }
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : 'Failed to generate suggestions.')
    } finally {
      setSuggestLoading(false)
    }
  }

  const renderSuggestBox = (
    section: 'summary' | 'experience' | 'projects' | 'skills' | 'achievements',
    currentText: string,
    context: string,
    onInsert: (option: string) => void,
    index?: number
  ) => {
    const isActive = suggestTarget?.section === section && suggestTarget?.index === index
    return (
      <div style={{ marginTop: '8px' }}>
        <button
          type="button"
          className="btn-secondary"
          style={{
            height: '28px',
            fontSize: '11.5px',
            padding: '0 10px',
            borderColor: 'rgba(56, 189, 248, 0.35)',
            color: '#7dd3fc'
          }}
          onClick={() => {
            if (isActive) {
              setSuggestTarget(null)
              return
            }
            setSuggestAnswers('')
            handleRequestSuggestLines(section, currentText, context, index)
          }}
        >
          ✦ Suggest lines
        </button>

        {isActive && (
          <div style={{ marginTop: '8px', background: 'var(--bg-subtle)', border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: '8px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {suggestLoading && (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Generating 3–5 suggestions...</div>
            )}

            {!suggestLoading && suggestError && (
              <div style={{ fontSize: '12px', color: 'var(--danger)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <span>{suggestError}</span>
                <button type="button" className="btn-secondary" style={{ height: '24px', fontSize: '11px' }} onClick={() => handleRequestSuggestLines(section, currentText, context, index, suggestAnswers)}>
                  Retry
                </button>
              </div>
            )}

            {!suggestLoading && suggestQuestions.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#38bdf8' }}>
                  Quick context needed before suggesting:
                </div>
                {suggestQuestions.map((q, qi) => (
                  <div key={qi} style={{ fontSize: '12px', color: 'var(--text-main)' }}>• {q}</div>
                ))}
                <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                  <input
                    type="text"
                    placeholder="Type a short answer (e.g. Frontend Dev, 2 yrs React)..."
                    value={suggestAnswers}
                    onChange={(e) => setSuggestAnswers(e.target.value)}
                    style={{ flex: 1, fontSize: '12px' }}
                  />
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ height: '32px', fontSize: '11.5px', padding: '0 12px' }}
                    disabled={!suggestAnswers.trim()}
                    onClick={() => handleRequestSuggestLines(section, currentText, context, index, suggestAnswers)}
                  >
                    Generate
                  </button>
                </div>
              </div>
            )}

            {!suggestLoading && suggestOptions.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>Click any option to insert (you can edit it right after):</div>
                {suggestOptions.map((opt, oi) => (
                  <button
                    key={oi}
                    type="button"
                    onClick={() => {
                      onInsert(opt)
                      setSuggestTarget(null)
                    }}
                    style={{
                      textAlign: 'left',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: '6px',
                      padding: '8px 10px',
                      fontSize: '12px',
                      color: 'var(--text-main)',
                      cursor: 'pointer',
                      lineHeight: 1.45
                    }}
                  >
                    + {opt}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  const handleImproveInBuilder = () => {
    const raw = resumeText.trim()
    const nextData = raw ? buildSyncedDataFromText(raw, builderData) : builderData
    if (raw) setBuilderData(nextData)
    const baseline = computeUnifiedResumeScore(builderDataToText(nextData), jobText).overall
    setBaselineBuilderScore(baseline)
    setShowImprovementPanel(true)
    navigateSubTab('builder')
  }

  const handleInsertKeywordLineIntoBoth = (section: TailorSection, line: string, keyword: string) => {
    const cleanLine = line.trim()
    if (!cleanLine) return

    setBuilderData((prev) => {
      if (section === 'skills') {
        const nextSkills = cleanLine.split(',').map((s) => s.trim()).filter(Boolean)
        const merged = Array.from(new Set([...prev.skills, ...nextSkills, keyword]))
        return { ...prev, skills: merged }
      }
      if (section === 'summary') {
        return { ...prev, summary: prev.summary ? `${prev.summary.trim()} ${cleanLine}` : cleanLine }
      }
      if (section === 'projects' && prev.projects.length > 0) {
        const nextProjects = [...prev.projects]
        nextProjects[0] = {
          ...nextProjects[0],
          description: nextProjects[0].description ? `${nextProjects[0].description.trim()}\n• ${cleanLine}` : `• ${cleanLine}`
        }
        return { ...prev, projects: nextProjects }
      }
      if (prev.experience.length > 0) {
        const nextExp = [...prev.experience]
        nextExp[0] = {
          ...nextExp[0],
          description: nextExp[0].description ? `${nextExp[0].description.trim()}\n• ${cleanLine}` : `• ${cleanLine}`
        }
        return { ...prev, experience: nextExp }
      }
      return prev
    })

    setResumeText((prev) => {
      if (!prev.trim()) return cleanLine
      return `${prev.trim()}\n${section === 'skills' ? cleanLine : `• ${cleanLine}`}`
    })

    if (!addedSkills.includes(keyword)) {
      setAddedSkills((prev) => [...prev, keyword])
    }
    setBuilderSyncNotice(`✓ Inserted "${keyword}" line into ${section}`)
    setTimeout(() => setBuilderSyncNotice(''), 3500)
  }

  const handleBuilderGenerateKwOptions = async (skill: string) => {
    setBuilderKwActive(skill)
    setBuilderKwConfirm(null)
    setBuilderKwLoading(true)
    setBuilderKwError('')
    setBuilderKwOptions([])
    try {
      const res = await addKeywordWithAiApi(token, {
        keyword: skill,
        confirmedHasSkill: true,
        resumeText: builderDataToText(builderData),
        jobText,
        jobTitle
      })
      const opts = res.options || []
      setBuilderKwOptions(opts)
      const drafts: Record<string, string> = {}
      opts.forEach((o) => { drafts[o.id] = o.line })
      setBuilderKwDrafts(drafts)
    } catch (err) {
      setBuilderKwError(err instanceof Error ? err.message : 'Failed to generate options.')
    } finally {
      setBuilderKwLoading(false)
    }
  }

  const handleRunMatch = async (e?: React.FormEvent, overrideResumeText?: string) => {
    if (e) e.preventDefault()
    const targetResume = (overrideResumeText ?? resumeText).trim()
    if (!targetResume || !jobText.trim() || matching) return

    // Auto-sync parsed content into builder as well
    syncResumeTextToBuilder(targetResume)

    setMatching(true)
    setMatcherError('')

    try {
      const res = await matchResumeWithJD(token, targetResume, jobText.trim(), jobTitle.trim())
      setMatchResult(res)
    } catch (err) {
      setMatcherError(err instanceof Error ? err.message : 'Failed to analyze resume match.')
    } finally {
      setMatching(false)
    }
  }

  const handleAddSkillToResume = (skill: string) => {
    const confirmed = window.confirm(
      `Confirm you actually have experience with "${skill}" before adding it to your resume.`
    )
    if (!confirmed) return

    // Add to resume text naturally
    if (!resumeText.toLowerCase().includes(skill.toLowerCase())) {
      setResumeText(prev => {
        if (prev.toLowerCase().includes('skills:')) {
          return prev.replace(/(skills:[^\n]*)/i, `$1, ${skill}`)
        }
        return `${prev}\n- ${skill}`
      })
    }
    if (!addedSkills.includes(skill)) {
      setAddedSkills(prev => [...prev, skill])
    }
    // Add to builder data
    if (!builderData.skills.some(s => s.toLowerCase() === skill.toLowerCase())) {
      setBuilderData(prev => ({ ...prev, skills: [...prev.skills, skill] }))
    }
  }

  const handleAddCustomSkill = () => {
    const val = newSkillInput.trim()
    if (!val) return
    if (!builderData.skills.includes(val)) {
      setBuilderData(prev => ({ ...prev, skills: [...prev.skills, val] }))
    }
    setNewSkillInput('')
  }

  const handleRemoveSkill = (skillToRemove: string) => {
    setBuilderData(prev => ({
      ...prev,
      skills: prev.skills.filter(s => s !== skillToRemove)
    }))
  }

  const handleAddRole = () => {
    setBuilderData(prev => ({
      ...prev,
      experience: [
        ...prev.experience,
        { company: '', role: '', duration: '', description: '' }
      ]
    }))
  }

  const handleRemoveRole = (index: number) => {
    setBuilderData(prev => ({
      ...prev,
      experience: prev.experience.filter((_, i) => i !== index)
    }))
  }

  const handleAddEducation = () => {
    setBuilderData(prev => ({
      ...prev,
      education: [
        ...prev.education,
        { institution: '', degree: '', year: '' }
      ]
    }))
  }

  const handleRemoveEducation = (index: number) => {
    setBuilderData(prev => ({
      ...prev,
      education: prev.education.filter((_, i) => i !== index)
    }))
  }

  // Server-enforced Premium Status (₹99 one-time via Razorpay)
  const [isPremium, setIsPremium] = useState(Boolean(externalIsPremium))
  const resumeTier: ResumeTier = isPremium ? 'pro_enhance' : 'free'
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false)
  const [upgradeReason, setUpgradeReason] = useState('')
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const cloudLoadedRef = useRef(false)

  useEffect(() => {
    if (externalIsPremium) setIsPremium(true)
  }, [externalIsPremium])

  useEffect(() => {
    if (!token) return
    getPremiumStatus(token)
      .then((res) => setIsPremium(Boolean(res.isPremium)))
      .catch(() => {})
  }, [token])

  const [savedProfiles, setSavedProfiles] = useState<SavedResumeRecord[]>([])
  const [activeProfileId, setActiveProfileId] = useState<string>('')
  const [profileTitleDraft, setProfileTitleDraft] = useState<string>('')
  const [savingProfile, setSavingProfile] = useState(false)

  // Load user's saved resume from PostgreSQL / db.json on mount
  useEffect(() => {
    if (!token) return
    let active = true
    listSavedResumesApi(token)
      .then(({ profiles }) => {
        if (active && Array.isArray(profiles)) setSavedProfiles(profiles)
      })
      .catch(() => {})
    getSavedResumeApi(token)
      .then(({ saved }) => {
        if (!active) return
        if (saved?.builder_data) {
          setBuilderData(saved.builder_data)
          if (saved.template_id) setSelectedTemplate(saved.template_id as TemplateId)
          if (saved.accent_hex) setSelectedAccent(saved.accent_hex)
          if (saved.paper_size === 'A4' || saved.paper_size === 'Letter') setPaperSize(saved.paper_size)
          if (saved.resume_text && !initialDraft?.resumeText) setResumeText(saved.resume_text)
          if (saved.job_text && !initialDraft?.jobText && !initialJdText) setJobText(saved.job_text)
          if (saved.job_title && !initialDraft?.jobTitle && !initialJobTitle) setJobTitle(saved.job_title)
          setSaveStatus('saved')
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) cloudLoadedRef.current = true
      })
    return () => { active = false }
  }, [token])

  const handleSaveResumeToAccount = async (silent = false) => {
    if (!token) return
    if (!silent) setSaveStatus('saving')
    try {
      await saveResumeApi(token, {
        title: builderData.fullName || 'My Resume',
        templateId: selectedTemplate,
        accentHex: selectedAccent,
        paperSize,
        builderData,
        resumeText,
        jobText,
        jobTitle,
        atsScore: matchResult?.matchScore ?? null
      })
      setSaveStatus('saved')
      if (!silent) {
        setBuilderSyncNotice('✓ Resume saved to your account')
        setTimeout(() => setBuilderSyncNotice(''), 3500)
      }
    } catch {
      setSaveStatus('error')
    }
  }

  const handleSaveNamedProfile = async (asNew = false) => {
    if (!token || savingProfile) return
    const title = (profileTitleDraft || jobTitle || builderData.title || builderData.fullName || 'Untitled Resume').trim()
    setSavingProfile(true)
    try {
      const { profile } = await saveNamedResumeApi(token, {
        id: asNew ? null : activeProfileId || null,
        title,
        templateId: selectedTemplate,
        accentHex: selectedAccent,
        paperSize,
        builderData,
        resumeText,
        jobText,
        jobTitle,
        atsScore: matchResult?.matchScore ?? null
      })
      setSavedProfiles((prev) => {
        const filtered = prev.filter((p) => String(p.id) !== String(profile.id))
        return [profile, ...filtered]
      })
      setActiveProfileId(String(profile.id))
      setProfileTitleDraft(profile.title || title)
      setBuilderSyncNotice(`✓ Saved resume version "${profile.title || title}"`)
      setTimeout(() => setBuilderSyncNotice(''), 3500)
    } catch {
      setBuilderSyncNotice('Failed to save resume version')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleLoadNamedProfile = (profileId: string) => {
    setActiveProfileId(profileId)
    const found = savedProfiles.find((p) => String(p.id) === String(profileId))
    if (!found) return
    if (found.builder_data) setBuilderData(found.builder_data)
    if (found.template_id) setSelectedTemplate(found.template_id as TemplateId)
    if (found.accent_hex) setSelectedAccent(found.accent_hex)
    if (found.paper_size === 'A4' || found.paper_size === 'Letter') setPaperSize(found.paper_size)
    if (found.resume_text) setResumeText(found.resume_text)
    if (found.job_text) setJobText(found.job_text)
    if (found.job_title) setJobTitle(found.job_title)
    setProfileTitleDraft(found.title || '')
    setBuilderSyncNotice(`✓ Loaded "${found.title || 'Saved Version'}"`)
    setTimeout(() => setBuilderSyncNotice(''), 3000)
  }

  const handleDeleteNamedProfile = async () => {
    if (!token || !activeProfileId) return
    try {
      await deleteSavedResumeApi(token, activeProfileId)
      setSavedProfiles((prev) => prev.filter((p) => String(p.id) !== String(activeProfileId)))
      setActiveProfileId('')
      setProfileTitleDraft('')
      setBuilderSyncNotice('✓ Deleted resume version')
      setTimeout(() => setBuilderSyncNotice(''), 3000)
    } catch {
      setBuilderSyncNotice('Failed to delete resume version')
    }
  }

  const handlePremiumUnlocked = async () => {
    setIsPremium(true)
    setUpgradeModalOpen(false)
    setUpgradeReason('')
    onPremiumUnlocked?.()
    setBuilderSyncNotice('✓ Premium unlocked via Razorpay! Full review, all 8 Pro templates & bullet enhancement enabled.')
    setTimeout(() => setBuilderSyncNotice(''), 4500)
    if (resumeText.trim() && jobText.trim()) {
      try {
        const refreshed = await matchResumeWithJD(token, resumeText.trim(), jobText.trim(), jobTitle.trim())
        setMatchResult(refreshed)
      } catch {}
    }
  }

  // Template Selection State (2 Free + 7 Premium — all previewable with watermark; Premium export/edit requires payment)
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>('clean_ats')
  const [selectedAccent, setSelectedAccent] = useState<string>(ACCENT_COLORS[0].hex)
  const [paperSize, setPaperSize] = useState<PaperSize>('A4')

  // Auto-save resume changes to account (debounced 2.5s)
  useEffect(() => {
    if (!token || !cloudLoadedRef.current) return
    const timer = setTimeout(() => {
      handleSaveResumeToAccount(true)
    }, 2500)
    return () => clearTimeout(timer)
  }, [token, builderData, selectedTemplate, selectedAccent, paperSize])

  const selectedTemplateMeta = RESUME_TEMPLATES.find(t => t.id === selectedTemplate)
  const isProFormatLocked = selectedTemplateMeta?.tier === 'premium' && !isPremium

  const handleSelectTemplate = (tplId: TemplateId) => {
    setSelectedTemplate(tplId)
  }

  const [enhancingBullets, setEnhancingBullets] = useState(false)

  // ── Feature 1: AI Tailor (Before/After Diff Review + Stable Targets + Undo) ──
  const [tailorOpen, setTailorOpen] = useState(false)
  const [tailorLoading, setTailorLoading] = useState(false)
  const [tailorError, setTailorError] = useState('')
  const [tailorChanges, setTailorChanges] = useState<TailorChangeItem[]>([])
  const [tailorUndoStack, setTailorUndoStack] = useState<Array<{ builderData: ResumeBuilderData; changes: TailorChangeItem[] }>>([])
  const [editingChangeId, setEditingChangeId] = useState<string | null>(null)
  const [editingChangeText, setEditingChangeText] = useState('')
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null)

  const getCurrentTargetValue = (data: ResumeBuilderData, target: TailorChangeItem['target']): string => {
    if (target.section === 'summary') return String(data.summary || '').trim()
    if (target.section === 'skills') return data.skills.join(', ')
    if (target.section === 'experience') {
      const exp = data.experience.find(
        (e) => `${String(e.company || '').trim()}::${String(e.role || '').trim()}` === target.itemKey
      )
      return exp ? String(exp.description || '').trim() : ''
    }
    if (target.section === 'projects') {
      const proj = data.projects.find((p) => String(p.name || '').trim() === target.itemKey)
      return proj ? String(proj.description || '').trim() : ''
    }
    return ''
  }

  const applyTargetValue = (data: ResumeBuilderData, target: TailorChangeItem['target'], nextVal: string): ResumeBuilderData => {
    if (target.section === 'summary') {
      return { ...data, summary: nextVal }
    }
    if (target.section === 'skills') {
      const nextSkills = nextVal.split(',').map((s) => s.trim()).filter(Boolean)
      return { ...data, skills: nextSkills }
    }
    if (target.section === 'experience') {
      return {
        ...data,
        experience: data.experience.map((e) =>
          `${String(e.company || '').trim()}::${String(e.role || '').trim()}` === target.itemKey
            ? { ...e, description: nextVal }
            : e
        )
      }
    }
    if (target.section === 'projects') {
      return {
        ...data,
        projects: data.projects.map((p) =>
          String(p.name || '').trim() === target.itemKey ? { ...p, description: nextVal } : p
        )
      }
    }
    return data
  }

  const handleRunAiTailor = async () => {
    setTailorOpen(true)
    setTailorLoading(true)
    setTailorError('')
    setEditingChangeId(null)
    try {
      const res = await tailorResumeApi(token, {
        builderData,
        jobText: jobText.trim(),
        jobTitle: jobTitle.trim()
      })
      setTailorChanges((res.changes || []).map((c) => ({ ...c, status: 'pending' })))
    } catch (err) {
      setTailorError(err instanceof Error ? err.message : 'Failed to generate AI Tailor suggestions.')
    } finally {
      setTailorLoading(false)
    }
  }

  const handleAcceptTailorChange = (changeId: string) => {
    const ch = tailorChanges.find((c) => c.id === changeId)
    if (!ch || ch.status === 'accepted') return
    const currentText = getCurrentTargetValue(builderData, ch.target)
    if (currentText !== ch.before.trim()) {
      setTailorChanges((prev) => prev.map((c) => (c.id === changeId ? { ...c, status: 'outdated' } : c)))
      return
    }
    const snapshot = {
      builderData: structuredClone(builderData),
      changes: structuredClone(tailorChanges)
    }
    setTailorUndoStack((prev) => [...prev, snapshot])
    setBuilderData((prev) => applyTargetValue(prev, ch.target, ch.after))
    setTailorChanges((prev) => prev.map((c) => (c.id === changeId ? { ...c, status: 'accepted' } : c)))
  }

  const handleRejectTailorChange = (changeId: string) => {
    setTailorChanges((prev) => prev.map((c) => (c.id === changeId ? { ...c, status: 'rejected' } : c)))
    if (editingChangeId === changeId) setEditingChangeId(null)
  }

  const handleAcceptAllTailor = () => {
    const pending = tailorChanges.filter((c) => c.status === 'pending')
    if (pending.length === 0) return
    const snapshot = {
      builderData: structuredClone(builderData),
      changes: structuredClone(tailorChanges)
    }
    let nextData = structuredClone(builderData)
    const nextChanges = tailorChanges.map((c) => {
      if (c.status !== 'pending') return c
      const currentText = getCurrentTargetValue(nextData, c.target)
      if (currentText !== c.before.trim()) {
        return { ...c, status: 'outdated' as const }
      }
      nextData = applyTargetValue(nextData, c.target, c.after)
      return { ...c, status: 'accepted' as const }
    })
    setTailorUndoStack((prev) => [...prev, snapshot])
    setBuilderData(nextData)
    setTailorChanges(nextChanges)
    setEditingChangeId(null)
  }

  const handleUndoTailor = () => {
    if (tailorUndoStack.length === 0) return
    const last = tailorUndoStack[tailorUndoStack.length - 1]
    setTailorUndoStack((prev) => prev.slice(0, -1))
    setBuilderData(last.builderData)
    setTailorChanges(last.changes)
    setEditingChangeId(null)
  }

  const handleRegenerateTailorChange = async (ch: TailorChangeItem) => {
    setRegeneratingId(ch.id)
    setTailorError('')
    try {
      const res = await tailorResumeApi(token, {
        builderData,
        jobText: jobText.trim(),
        jobTitle: jobTitle.trim(),
        regenerateTarget: { section: ch.target.section, itemKey: ch.target.itemKey }
      })
      const fresh = res.changes?.[0]
      if (fresh) {
        setTailorChanges((prev) =>
          prev.map((c) => (c.id === ch.id ? { ...fresh, status: 'pending' } : c))
        )
      }
    } catch (err) {
      setTailorError(err instanceof Error ? err.message : 'Failed to regenerate suggestion.')
    } finally {
      setRegeneratingId(null)
    }
  }

  const handleDeepEnhanceBullets = async () => {
    if (!isPremium) {
      setUpgradeReason('1-Click AI Resume & Bullet Enhancement requires Premium (₹99 one-time).')
      setUpgradeModalOpen(true)
      return
    }
    setEnhancingBullets(true)
    try {
      const bullets = builderData.experience.map(e => e.description)
      const res = await enhanceBulletsApi(token, bullets, jobText, jobTitle, builderData.summary)
      setBuilderData(prev => ({
        ...prev,
        summary: res.tailoredSummary
          ? res.tailoredSummary
          : prev.summary
          ? prev.summary.replace(/\b(I|My|We)\s+/gi, '').replace(/\bworked on\b/gi, 'Engineered').trim()
          : prev.summary,
        experience: prev.experience.map((exp, idx) => ({
          ...exp,
          description: res.enhanced[idx] ?? exp.description
        }))
      }))
      setBuilderSyncNotice(
        res.mode === 'ai'
          ? '✓ AI-tailored your summary & experience bullets for the target role'
          : '✓ Enhanced experience bullets with stronger action verbs (add your own metrics where needed)'
      )
      setTimeout(() => setBuilderSyncNotice(''), 4500)
    } catch (err) {
      setUpgradeReason(err instanceof Error ? err.message : 'Premium access required.')
      setUpgradeModalOpen(true)
    } finally {
      setEnhancingBullets(false)
    }
  }

  const builderPlainText = builderDataToText(builderData)
  const builderPlaceholders = findPlaceholders(builderPlainText)
  const unifiedBuilderScore = computeUnifiedResumeScore(builderPlainText, jobText)
  const displayBuilderScore = unifiedBuilderScore

  const handlePrintResume = async () => {
    if (builderPlaceholders.length > 0) {
      setBuilderSyncNotice(`⚠ Replace placeholder(s) before exporting: ${builderPlaceholders.join(', ')}`)
      setTimeout(() => setBuilderSyncNotice(''), 5000)
      return
    }
    const el = document.getElementById('active-printable-resume-sheet')
    if (!el) return
    try {
      const exported = await exportResumeApi(token, {
        templateId: selectedTemplate,
        accentHex: selectedAccent,
        paperSize,
        data: builderData,
        renderedBodyHtml: el.innerHTML
      })
      const win = window.open('', '_blank', 'width=850,height=750')
      if (!win) return
      win.document.write(exported.html)
      win.document.close()
      win.focus()
      setTimeout(() => win.print(), 400)
    } catch (err) {
      setUpgradeReason(err instanceof Error ? err.message : 'Premium access required to export this template.')
      setUpgradeModalOpen(true)
    }
  }

  return (
    <PageContainer maxWidth="1200px">
      <div style={{ marginBottom: '12px' }}>
        <button
          type="button"
          className="btn-secondary"
          style={{ height: '32px', fontSize: '13px', padding: '0 12px' }}
          onClick={handleGlobalBack}
        >
          ← Back
        </button>
      </div>

      <PageHeader
        title="ATS Resume Builder"
        subtitlePrefix="Match candidate resumes against job descriptions with"
        rotatingPhrases={['keyword density checks', 'action verb audits', 'readability checks', 'contact verification']}
        subtitleSuffix=""
      />

      {/* Simple text sub-tabs with underline */}
      <div className="subtabs-bar">
        <button
          type="button"
          className={`subtab-link ${activeSubTab === 'matcher' ? 'active' : ''}`}
          onClick={() => navigateSubTab('matcher')}
        >
          ATS Matcher &amp; Score
        </button>
        <button
          type="button"
          className={`subtab-link ${activeSubTab === 'enhancv' ? 'active' : ''}`}
          onClick={() => navigateSubTab('enhancv')}
        >
          Resume Viewer {matchResult ? `(${matchResult.matchScore}%)` : ''}
        </button>
        <button
          type="button"
          className={`subtab-link ${activeSubTab === 'builder' ? 'active' : ''}`}
          onClick={() => navigateSubTab('builder')}
        >
          Interactive Resume Builder
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeSubTab}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
      {/* ── SUB-TAB 1: ATS MATCHER ── */}
      {activeSubTab === 'matcher' && (
        <div className="ats-matcher-layout animate-fade-in">
          <div className="ats-grid">
            {/* Left Column: Inputs + AI Resume Coach */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
            <form className="ats-card" onSubmit={handleRunMatch}>
              <div className="ats-card-header">
                <h3>Target Job &amp; Candidate Resume</h3>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ height: '32px', fontSize: '12px' }}
                  onClick={() => {
                    setResumeText(sampleResumeText)
                    setJobText(`Job Title: Senior Software Engineer\nRequirements:\n- 4+ years of TypeScript, React, and Node.js experience\n- Production knowledge of Docker, PostgreSQL, and AWS\n- Experience building scalable cloud APIs and microservices`)
                    setJobTitle('Senior Full-Stack Engineer')
                    setTargetCompany('CloudScale Inc.')
                    syncResumeTextToBuilder(sampleResumeText)
                  }}
                >
                  Load Sample Data
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '14px' }}>
                <div className="input-field" style={{ margin: 0 }}>
                  <label>Target Role / Title</label>
                  <input
                    type="text"
                    className="ats-title-input"
                    placeholder={roleCycling.placeholder}
                    onFocus={roleCycling.onFocus}
                    onBlur={roleCycling.onBlur}
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                  />
                </div>
                <div className="input-field" style={{ margin: 0 }}>
                  <label>Target Company (Optional)</label>
                  <input
                    type="text"
                    className="ats-title-input"
                    placeholder={companyCycling.placeholder}
                    onFocus={companyCycling.onFocus}
                    onBlur={companyCycling.onBlur}
                    value={targetCompany}
                    onChange={(e) => setTargetCompany(e.target.value)}
                  />
                </div>
              </div>

              {/* Hidden File Inputs */}
              <input
                type="file"
                ref={jdFileInputRef}
                style={{ display: 'none' }}
                accept=".pdf,.docx,.doc,.txt,.md"
                onChange={handleJdFileUpload}
              />
              <input
                type="file"
                ref={resumeFileInputRef}
                style={{ display: 'none' }}
                accept=".pdf,.docx,.doc,.txt,.md"
                onChange={handleResumeFileUpload}
              />

              {uploadNotice && (
                <div className={`notice ${uploadNotice.startsWith('✓') ? 'success' : 'info'} animate-fade-in`}>
                  {uploadNotice}
                </div>
              )}

              {/* Target Job Description with Upload Button */}
              <div className="input-field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ margin: 0 }}>Target Job Description Requirements</label>
                  <button
                    type="button"
                    className="text-btn-secondary"
                    onClick={() => jdFileInputRef.current?.click()}
                    disabled={jdFileParsing}
                    title="Upload JD file (PDF, DOCX, TXT)"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '3px 8px', fontSize: '0.72rem' }}
                  >
                    <IconUpload size={13} />
                    <span>{jdFileParsing ? 'Extracting text...' : jdFileName ? `JD: ${jdFileName.slice(0, 15)}...` : 'Upload JD (PDF/DOCX/TXT)'}</span>
                  </button>
                </div>
                <textarea
                  className="ats-textarea"
                  rows={6}
                  placeholder="Paste the target job description requirements here, or click 'Upload JD' above to auto-extract text..."
                  value={jobText}
                  onChange={(e) => setJobText(e.target.value)}
                  required
                />
              </div>

              {/* Candidate Resume with Upload Button */}
              <div className="input-field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ margin: 0 }}>Your Candidate Resume Text</label>
                  <button
                    type="button"
                    className="text-btn-secondary"
                    onClick={() => resumeFileInputRef.current?.click()}
                    disabled={resumeFileParsing}
                    title="Upload Resume file (PDF, DOCX, TXT)"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '3px 8px', fontSize: '0.72rem' }}
                  >
                    <IconUpload size={13} />
                    <span>{resumeFileParsing ? 'Extracting text...' : resumeFileName ? `Resume: ${resumeFileName.slice(0, 15)}...` : 'Upload Resume (PDF/DOCX/TXT)'}</span>
                  </button>
                </div>
                <textarea
                  className="ats-textarea"
                  rows={9}
                  placeholder="Paste your full resume text here, or click 'Upload Resume' above to auto-extract text from PDF/DOCX..."
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  required
                />
              </div>

              {matcherError && <div className="notice error">{matcherError}</div>}

              <button
                type="submit"
                className="primary-action run-match-btn"
                disabled={matching || !resumeText.trim() || !jobText.trim()}
              >
                {matching ? (
                  <span className="btn-spinner-row"><span className="spinner" /> Calculating ATS Match Score...</span>
                ) : (
                  'Run ATS Keyword Match Analysis'
                )}
              </button>
            </form>

            {matchResult && (
              <div
                className="ats-card"
                style={{
                  borderLeft: '3px solid #38bdf8',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--text-main)' }}>
                    ✦ AI Resume Coach
                  </span>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: '#38bdf8', background: 'rgba(56, 189, 248, 0.12)', padding: '2px 8px', borderRadius: '999px' }}>
                    HYBRID ATS AI
                  </span>
                </div>

                {!isPremium ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                      Unlock AI-tailored summary rewrites, transferable skill mapping, and prioritized fixes for <strong>{matchResult.jobTitle || 'this role'}</strong>.
                    </p>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ alignSelf: 'flex-start', height: '32px', fontSize: '12px' }}
                      onClick={() => {
                        setUpgradeReason('Unlock AI Resume Coach & full line-by-line review (₹99 one-time).')
                        setUpgradeModalOpen(true)
                      }}
                    >
                      Unlock AI Coach ₹99
                    </button>
                  </div>
                ) : matchResult.aiInsights ? (
                  <>
                    {matchResult.aiInsights.tailoredSummary && (
                      <div>
                        <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-subtle)', marginBottom: '4px' }}>
                          Suggested Summary for {matchResult.jobTitle}:
                        </div>
                        <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: '0 0 10px', lineHeight: 1.6 }}>
                          {matchResult.aiInsights.tailoredSummary}
                        </p>
                      </div>
                    )}

                    {matchResult.aiInsights.semanticMatches.length > 0 && (
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                        <strong style={{ color: 'var(--text-main)' }}>Transferable / Related Skills: </strong>
                        {matchResult.aiInsights.semanticMatches.join(', ')}
                      </div>
                    )}

                    {matchResult.aiInsights.topFixes.length > 0 && (
                      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                        {matchResult.aiInsights.topFixes.map((fix, idx) => (
                          <li key={idx}>• {fix}</li>
                        ))}
                      </ul>
                    )}

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                      {matchResult.aiInsights.tailoredSummary && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ height: '30px', fontSize: '12px', padding: '0 12px' }}
                          onClick={() => {
                            const suggested = matchResult.aiInsights?.tailoredSummary
                            if (!suggested) return
                            setBuilderData(prev => ({ ...prev, summary: suggested }))
                            setBuilderSyncNotice('✓ Applied AI-tailored summary to Resume Builder')
                            setTimeout(() => setBuilderSyncNotice(''), 4500)
                            setActiveSubTab('builder')
                          }}
                        >
                          Apply Summary to Builder →
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ height: '30px', fontSize: '12px', padding: '0 12px' }}
                        onClick={() => {
                          handleImproveInBuilder()
                          setTailorOpen(true)
                        }}
                      >
                        ✦ Open AI Tailor →
                      </button>
                    </div>
                  </>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                      AI Resume Coach insights were unavailable for this run. You can retry the analysis or open AI Tailor directly in the Resume Builder.
                    </p>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ height: '30px', fontSize: '12px' }}
                        onClick={() => handleRunMatch()}
                      >
                        ↻ Retry AI Coach
                      </button>
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ height: '30px', fontSize: '12px' }}
                        onClick={() => {
                          handleImproveInBuilder()
                          setTailorOpen(true)
                        }}
                      >
                        ✦ Open AI Tailor →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            </div>

            {/* Right Card: Match Results */}
            <div className="ats-card results-side">
              <div className="ats-card-header" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
                <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0 }}>ATS Match Analysis &amp; Keyword Gaps</h3>
                  {matchResult && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setActiveSubTab('enhancv')}
                      style={{ fontSize: '12px', height: '28px', padding: '0 10px' }}
                    >
                      Resume Viewer →
                    </button>
                  )}
                </div>

                {/* High MATCH label on its own line under the title (Bug 2) */}
                {matchResult && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className={`match-level-badge ${matchResult.matchLevel.toLowerCase()}`}>
                      {matchResult.matchLevel} MATCH
                    </span>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Target threshold: 75%+ for tier-1 ATS filters
                    </span>
                  </div>
                )}
              </div>

              {matchResult ? (() => {
                const score = matchResult.matchScore
                const strokeColor = score >= 75 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444'
                const totalReq = matchResult.stats.totalJdSkillsRequired || 1
                const skillMatchPct = Math.min(100, Math.round((matchResult.stats.totalMatchedSkills / totalReq) * 100))
                const hasEmail = /[\w.-]+@[\w.-]+\.\w+/.test(resumeText)
                const hasPhone = /[\d()\-+.\s]{8,}/.test(resumeText)
                const hasSkillsSection = /skills|technologies|stack|proficiencies/i.test(resumeText)
                const hasGoodWordCount = matchResult.stats.wordCountResume >= 450 && matchResult.stats.wordCountResume <= 800

                return (
                  <div className="ats-results-body animate-scale-up">
                    {/* Sleek Linear-Style Score Header */}
                    <div
                      style={{
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '10px',
                        padding: '16px 18px',
                        marginBottom: '14px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap', marginBottom: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
                          <span style={{ fontSize: '34px', fontWeight: 800, color: strokeColor, lineHeight: 1, letterSpacing: '-0.03em' }}>
                            {score}%
                          </span>
                          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                            ATS Match
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-muted)' }}>
                          <span>Skills: <strong style={{ color: 'var(--text-main)' }}>{matchResult.stats.totalMatchedSkills}/{matchResult.stats.totalJdSkillsRequired}</strong> ({skillMatchPct}%)</span>
                          <span>•</span>
                          <span>Resume: <strong style={{ color: hasGoodWordCount ? 'var(--safe)' : 'var(--text-main)' }}>{matchResult.stats.wordCountResume}w</strong></span>
                          <span>•</span>
                          <span>JD: <strong style={{ color: 'var(--text-main)' }}>{matchResult.stats.wordCountJd}w</strong></span>
                        </div>
                      </div>

                      <div style={{ height: '6px', width: '100%', background: 'rgba(148, 163, 184, 0.14)', borderRadius: '999px', overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${Math.max(4, Math.min(100, score))}%`,
                            background: strokeColor,
                            borderRadius: '999px',
                            transition: 'width 0.6s ease'
                          }}
                        />
                      </div>
                    </div>

                    {/* 4-Pillar Breakdown with Mini Bars */}
                    {matchResult.subScores && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px', marginBottom: '16px' }}>
                        {[
                          { label: 'Keywords', weight: '40%', val: matchResult.subScores.keywords },
                          { label: 'Impact', weight: '25%', val: matchResult.subScores.impact },
                          { label: 'Action Verbs', weight: '20%', val: matchResult.subScores.actionVerbs },
                          { label: 'Format', weight: '15%', val: matchResult.subScores.format }
                        ].map((pillar) => {
                          const pColor = pillar.val >= 75 ? 'var(--safe)' : pillar.val >= 50 ? 'var(--warn)' : 'var(--danger)'
                          return (
                            <div
                              key={pillar.label}
                              style={{
                                background: 'var(--bg-subtle)',
                                border: '1px solid var(--border-subtle)',
                                borderRadius: '8px',
                                padding: '10px 12px'
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-subtle)', marginBottom: '4px' }}>
                                <span>{pillar.label}</span>
                                <span>{pillar.weight}</span>
                              </div>
                              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                                {pillar.val}%
                              </div>
                              <div style={{ height: '3px', width: '100%', background: 'rgba(148, 163, 184, 0.14)', borderRadius: '999px', overflow: 'hidden' }}>
                                <div style={{ height: '100%', width: `${Math.max(5, pillar.val)}%`, background: pColor, borderRadius: '999px' }} />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    {/* Compact 2-Column ATS Pre-Flight Audit */}
                    <div className="ats-section-divider" style={{ marginTop: '8px', paddingTop: '14px' }}>
                      <div className="ats-checklist-title" style={{ marginBottom: '10px' }}>
                        <h4 className="ats-section-heading" style={{ margin: 0 }}>Pre-Flight Checks</h4>
                        <span style={{ fontSize: '11.5px', color: 'var(--text-subtle)' }}>Parser Standards</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '8px' }}>
                        {[
                          { label: 'Contact Info', ok: hasEmail && hasPhone, status: hasEmail && hasPhone ? 'Passed' : 'Review' },
                          { label: 'Skills Section', ok: hasSkillsSection, status: hasSkillsSection ? 'Passed' : 'Review' },
                          { label: `Length (${matchResult.stats.wordCountResume}w)`, ok: hasGoodWordCount, status: hasGoodWordCount ? 'Passed' : 'Aim 450–800w' },
                          { label: 'ATS Readiness', ok: score >= 60, status: `${score}%` }
                        ].map((chk) => (
                          <div
                            key={chk.label}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              padding: '8px 12px',
                              borderRadius: '8px',
                              background: 'var(--bg-subtle)',
                              border: '1px solid var(--border-subtle)',
                              fontSize: '12.5px'
                            }}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: '7px', color: 'var(--text-main)' }}>
                              {chk.ok ? <IconCheckCircle size={14} color="#10b981" /> : <IconAlertTriangle size={14} color="#f59e0b" />}
                              <span>{chk.label}</span>
                            </span>
                            <span style={{ fontSize: '11.5px', fontWeight: 600, color: chk.ok ? 'var(--safe)' : 'var(--warn)' }}>
                              {chk.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Keywords & Skills */}
                    <div className="ats-section-divider">
                      <h4 className="ats-section-heading">Keywords &amp; Skills</h4>
                      {matchResult.noBankSkillsInJd && (
                        <div style={{ fontSize: '12px', color: 'var(--text-main)', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: '8px', padding: '10px 12px', marginBottom: '12px', lineHeight: 1.5 }}>
                          <strong>Domain Notice:</strong> This job description does not contain keywords from our standard technical <code>SKILL_BANK</code>. Your deterministic score uses your resume&apos;s own detected skills to prevent divide-by-zero distortion.
                          {matchResult.aiDetectedJdKeywords && matchResult.aiDetectedJdKeywords.length > 0 && (
                            <div style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                              <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 600 }}>AI-Detected JD Terms (Informational):</span>
                              {matchResult.aiDetectedJdKeywords.map((kw) => (
                                <span key={kw} style={{ fontSize: '11px', padding: '2px 7px', borderRadius: '999px', background: 'rgba(56, 189, 248, 0.14)', color: 'var(--text-main)' }}>
                                  {kw}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      {!matchResult.noBankSkillsInJd && matchResult.subScores && matchResult.subScores.keywords < 25 && (
                        <div style={{ fontSize: '12px', color: 'var(--danger)', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '8px', padding: '10px 12px', marginBottom: '12px' }}>
                          <strong>Role Mismatch:</strong> Only {matchResult.subScores.keywords}% keyword overlap with this job description. This resume appears tailored for a different role or domain.
                        </div>
                      )}
                      <div className="skills-block">
                        <h4>Matched Keywords ({matchResult.matchedSkills.length})</h4>
                        <div className="skills-chip-cloud">
                          {matchResult.matchedSkills.length > 0 ? (
                            matchResult.matchedSkills.map((s) => (
                              <span key={s} className="skill-chip pass">✓ {s}</span>
                            ))
                          ) : (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No exact keyword overlaps detected yet.</span>
                          )}
                        </div>
                      </div>

                      <div className="skills-block" style={{ marginTop: '16px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <h4 style={{ margin: 0 }}>
                            Missing Skills ({isPremium ? matchResult.missingSkills.length : (matchResult.lockedMissingSkillCount ?? matchResult.missingSkills.length)})
                          </h4>
                          {isPremium && addedSkills.length > 0 && (
                            <button
                              type="button"
                              className="text-btn-secondary"
                              onClick={() => handleRunMatch()}
                              disabled={matching}
                              style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                            >
                              ↻ Recalculate Score
                            </button>
                          )}
                        </div>
                        {!isPremium && (matchResult.lockedMissingSkillCount || 0) > 0 ? (
                          <div style={{ position: 'relative', border: '1px solid var(--border)', borderRadius: '10px', padding: '14px', background: 'var(--bg-subtle)', marginTop: '8px' }}>
                            <div aria-hidden="true" style={{ filter: 'blur(5px)', userSelect: 'none', pointerEvents: 'none', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                              <span className="skill-chip">Placeholder Skill A</span>
                              <span className="skill-chip">Placeholder Skill B</span>
                              <span className="skill-chip">Placeholder Phrase C</span>
                            </div>
                            <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                🔒 {matchResult.lockedMissingSkillCount} missing keyword suggestion(s) locked
                              </span>
                              <button
                                type="button"
                                className="btn-primary"
                                style={{ height: '30px', fontSize: '12px' }}
                                onClick={() => {
                                  setUpgradeReason('Unlock missing keyword suggestions & full line-by-line review (₹99 one-time).')
                                  setUpgradeModalOpen(true)
                                }}
                              >
                                Unlock Full Review ₹99
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {matchResult.missingSkills.length > 0 && (
                              <p className="missing-hint">Click any missing keyword to confirm and add it to your resume:</p>
                            )}
                            <div className="skills-chip-cloud">
                              {matchResult.missingSkills.length > 0 ? (
                                matchResult.missingSkills.map((s) => {
                                  const isAdded = addedSkills.includes(s) || resumeText.toLowerCase().includes(s.toLowerCase())
                                  return (
                                    <button
                                      key={s}
                                      type="button"
                                      className={`ats-missing-pill-btn ${isAdded ? 'added' : ''}`}
                                      onClick={() => !isAdded && handleAddSkillToResume(s)}
                                      title={isAdded ? 'Skill already added' : `Click to confirm "${s}"`}
                                    >
                                      {isAdded ? `✓ ${s} Added` : `+ ${s}`}
                                    </button>
                                  )
                                })
                              ) : (
                                <span style={{ fontSize: '0.75rem', color: 'var(--safe)' }}>✓ Outstanding! All key job requirements found in your resume.</span>
                              )}
                            </div>
                          </>
                        )}
                      </div>

                      <div className="ats-section-divider">
                        <h4 className="ats-section-heading">Suggestions {(!isPremium && (matchResult.lockedRecommendationCount || 0) > 0) ? '(Top 2 Free)' : ''}</h4>
                        <ul className="rec-list" style={{ margin: 0, paddingLeft: '18px' }}>
                          {matchResult.recommendations.map((rec, i) => (
                            <li key={i} style={{ marginBottom: '6px', fontSize: '14px', lineHeight: 1.5 }}>{rec}</li>
                          ))}
                        </ul>
                        {!isPremium && (matchResult.lockedRecommendationCount || 0) > 0 && (
                          <div style={{ marginTop: '12px', border: '1px solid var(--border)', borderRadius: '10px', padding: '14px', background: 'var(--bg-subtle)' }}>
                            <div aria-hidden="true" style={{ filter: 'blur(5px)', userSelect: 'none', pointerEvents: 'none', fontSize: '13px', color: 'var(--text-muted)' }}>
                              • Locked detailed fix #3: Placeholder recommendation text for premium audit.<br />
                              • Locked detailed fix #4: Placeholder line-by-line enhancement tip.
                            </div>
                            <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                🔒 +{matchResult.lockedRecommendationCount} more issue(s) &amp; line-by-line fixes locked
                              </span>
                              <button
                                type="button"
                                className="btn-primary"
                                style={{ height: '30px', fontSize: '12px' }}
                                onClick={() => {
                                  setUpgradeReason('Unlock all issues, fixes & full line-by-line review (₹99 one-time).')
                                  setUpgradeModalOpen(true)
                                }}
                              >
                                Unlock Full Review ₹99
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '12px', marginTop: '24px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => setActiveSubTab('enhancv')}
                          style={{ flex: 1, minWidth: '180px' }}
                        >
                          <IconFileText size={16} />
                          <span>Open Resume Viewer →</span>
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={handleImproveInBuilder}
                          style={{ flex: 1, minWidth: '180px' }}
                        >
                          Improve in Resume Builder →
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })() : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div className="card" style={{ padding: '24px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                      <IconFileText size={16} color="var(--accent)" />
                      <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Ready for ATS Evaluation
                      </h3>
                    </div>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.55, margin: 0 }}>
                      <TypewriterText text="Paste job requirements and candidate resume text on the left to calculate compatibility score." speed={20} />
                    </p>
                  </div>

                  {/* "How the score works" 4-item truthful breakdown */}
                  <div className="card" style={{ padding: '24px' }}>
                    <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 16px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      How the Score Works
                    </h3>
                    <StaggerContainer as="div" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <StaggerItem>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-main)' }}>
                            1. Keyword alignment (40%)
                          </span>
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                            Cross-references hard technical skills, tools, and domain requirements between candidate resume and job posting.
                          </span>
                        </div>
                      </StaggerItem>

                      <StaggerItem>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-main)' }}>
                            2. Impact quantification (25%)
                          </span>
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                            Evaluates quantifiable metrics, dollar values, percentages, and engineering benchmarks within bullet points.
                          </span>
                        </div>
                      </StaggerItem>

                      <StaggerItem>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-main)' }}>
                            3. Action verb strength (20%)
                          </span>
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                            Penalizes passive phrasing ("worked on", "responsible for") in favor of assertive leadership verbs ("architected", "spearheaded").
                          </span>
                        </div>
                      </StaggerItem>

                      <StaggerItem>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-main)' }}>
                            4. ATS parser compliance (15%)
                          </span>
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                            Verifies valid email/phone headers, categorized skill sections, and optimal single-page word length (450–800 words).
                          </span>
                        </div>
                      </StaggerItem>
                    </StaggerContainer>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── SUB-TAB 2: ENHANCV HIGHLIGHTED RESUME & ATS AUDIT ── */}
      {activeSubTab === 'enhancv' && (
        <div className="animate-fade-in" style={{ width: '100%' }}>
          {matchResult ? (
            <EnhancvResumeViewer
              resumeText={resumeText}
              setResumeText={setResumeText}
              matchResult={matchResult}
              resumeFileUrl={resumeFileUrl}
              resumeFileName={resumeFileName}
              token={token}
              jobText={jobText}
              jobTitle={jobTitle}
              isPremium={isPremium}
              onUnlockFullReview={() => {
                setUpgradeReason('Unlock full line-by-line review, all issues, and missing keyword suggestions (₹99 one-time).')
                setUpgradeModalOpen(true)
              }}
              onRecalculate={(updatedText?: string) => handleRunMatch(undefined, updatedText)}
              onAddSkill={handleAddSkillToResume}
              onInsertKeywordLine={handleInsertKeywordLineIntoBoth}
              onSwitchToBuilder={handleImproveInBuilder}
            />
          ) : (
            <div
              className="ats-card"
              style={{
                padding: '48px 24px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px'
              }}
            >
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '16px',
                  background: 'var(--bg-card-subtle)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <IconFileText size={32} color="var(--accent)" />
              </div>
              <h3 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: 600, letterSpacing: 'normal' }}>
                Interactive Resume Audit &amp; Highlighting
              </h3>
              <p style={{ maxWidth: '560px', color: 'var(--text-muted)', fontSize: '0.84rem', margin: 0, lineHeight: 1.6 }}>
                To view your resume with live color-coded point highlights (matched skills, metrics, weak verbs, buzzwords) and section-by-section audit prescriptions, run a match in the ATS Matcher first.
              </p>
              <button
                type="button"
                className="primary-action"
                onClick={() => {
                  setActiveSubTab('matcher')
                  if (!matchResult && resumeText.trim() && jobText.trim()) {
                    handleRunMatch()
                  }
                }}
                style={{ marginTop: '8px' }}
              >
                Go to ATS Matcher &amp; Evaluate Resume →
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── SUB-TAB 2: RESUME BUILDER & LIVE A4 PREVIEW ── */}
      {activeSubTab === 'builder' && (
        <div className="builder-two-col-grid">
          {/* Top Sync Action Bar */}
          <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: '12px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '14px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ minWidth: '220px', flex: '1 1 260px' }}>
                <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--text-main)', marginBottom: '2px' }}>
                  Sync with Parsed Resume
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Auto-populate contact details, experience, skills, and education from your uploaded document.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setBuilderData(sampleBuilderData)}
              >
                Load Sample Data
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => syncResumeTextToBuilder()}
              >
                Sync from resume
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={saveStatus === 'saving'}
                onClick={() => handleSaveResumeToAccount(false)}
              >
                {saveStatus === 'saving'
                  ? 'Saving...'
                  : saveStatus === 'saved'
                  ? '✓ Saved'
                  : 'Save Resume'}
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setTailorOpen((prev) => !prev)}
              >
                ✦ AI Tailor {tailorChanges.filter((c) => c.status === 'pending').length > 0 ? `(${tailorChanges.filter((c) => c.status === 'pending').length})` : ''}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={enhancingBullets}
                onClick={handleDeepEnhanceBullets}
              >
                {enhancingBullets
                  ? '✦ Tailoring...'
                  : resumeTier === 'pro_enhance'
                  ? '✨ Quick Enhance (Pro)'
                  : '🔒 Quick Enhance (₹99)'}
              </button>
              {matchResult && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowImprovementPanel((prev) => !prev)}
                >
                  {showImprovementPanel ? 'Hide ATS Panel' : 'ATS Suggestions'}
                </button>
              )}
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: '12px' }}
                onClick={() => {
                  setUpgradeReason('')
                  setUpgradeModalOpen(true)
                }}
              >
                Plan: {isPremium ? 'Pro Unlocked' : 'Free (Upgrade)'}
              </button>
              </div>
            </div>

            {/* Multiple Saved Resume Versions Bar */}
            {token && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  paddingTop: '10px',
                  borderTop: '1px solid var(--border-subtle, var(--border))'
                }}
              >
                <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-subtle)', marginRight: '4px' }}>
                  Saved Versions ({savedProfiles.length}):
                </span>
                <select
                  value={activeProfileId}
                  onChange={(e) => handleLoadNamedProfile(e.target.value)}
                  aria-label="Switch saved resume version"
                  style={{
                    height: '30px',
                    fontSize: '12px',
                    padding: '0 8px',
                    borderRadius: '6px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-main)',
                    minWidth: '170px'
                  }}
                >
                  <option value="">Current Draft (Default)</option>
                  {savedProfiles.map((p) => (
                    <option key={String(p.id)} value={String(p.id)}>
                      {p.title || 'Untitled Resume'} {p.ats_score != null ? `(${p.ats_score}%)` : ''}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={profileTitleDraft}
                  onChange={(e) => setProfileTitleDraft(e.target.value)}
                  placeholder="Version name (e.g. Frontend Role)"
                  style={{
                    height: '30px',
                    fontSize: '12px',
                    padding: '0 10px',
                    borderRadius: '6px',
                    background: 'var(--bg-input, var(--bg-subtle))',
                    border: '1px solid var(--border)',
                    color: 'var(--text-main)',
                    width: '210px'
                  }}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ height: '30px', fontSize: '11.5px', padding: '0 10px' }}
                  disabled={savingProfile}
                  onClick={() => handleSaveNamedProfile(true)}
                >
                  {savingProfile ? 'Saving...' : '+ Save as New Version'}
                </button>
                {activeProfileId && (
                  <>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ height: '30px', fontSize: '11.5px', padding: '0 10px' }}
                      disabled={savingProfile}
                      onClick={() => handleSaveNamedProfile(false)}
                    >
                      Update Version
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ height: '30px', fontSize: '11.5px', padding: '0 8px', color: 'var(--danger)' }}
                      onClick={handleDeleteNamedProfile}
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
            )}
            {builderSyncNotice && (
              <div
                style={{
                  width: '100%',
                  fontSize: '12.5px',
                  color: 'var(--safe)',
                  fontWeight: 500,
                  background: 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid rgba(16, 185, 129, 0.25)',
                  borderRadius: '8px',
                  padding: '8px 12px'
                }}
              >
                {builderSyncNotice}
              </div>
            )}
          </div>

          {/* Unified 4-Pillar Score Bar (Keywords 40% • Impact 25% • Action Verbs 20% • Format 15%) */}
          <div style={{ gridColumn: '1 / -1', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-subtle)' }}>
                  Unified ATS Score
                </span>
                <span style={{ fontSize: '15px', fontWeight: 800, color: displayBuilderScore.overall >= 75 ? 'var(--safe)' : displayBuilderScore.overall >= 50 ? 'var(--warn)' : 'var(--danger)' }}>
                  {displayBuilderScore.overall}/100
                </span>
                {baselineBuilderScore !== null && (() => {
                  const delta = displayBuilderScore.overall - baselineBuilderScore
                  return (
                    <span
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: delta >= 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                        color: delta >= 0 ? 'var(--safe)' : 'var(--danger)',
                        border: `1px solid ${delta >= 0 ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`
                      }}
                    >
                      Old: {baselineBuilderScore}% → New: {displayBuilderScore.overall}% ({delta >= 0 ? `+${delta}` : delta})
                    </span>
                  )
                })()}
              </div>
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-muted)' }}>
                <span>Keywords (40%): <strong style={{ color: 'var(--text-main)' }}>{displayBuilderScore.keywords}%</strong></span>
                <span>Impact (25%): <strong style={{ color: 'var(--text-main)' }}>{displayBuilderScore.impact}%</strong></span>
                <span>Action Verbs (20%): <strong style={{ color: 'var(--text-main)' }}>{displayBuilderScore.actionVerbs}%</strong></span>
                <span>Format (15%): <strong style={{ color: 'var(--text-main)' }}>{displayBuilderScore.format}%</strong></span>
                <span>Words: <strong style={{ color: 'var(--text-main)' }}>{displayBuilderScore.wordCount}</strong></span>
              </div>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {unifiedBuilderScore.tips[0]}
            </div>
          </div>

          {/* Feature 2: ATS Suggestions Side/Top Panel inside Builder */}
          {showImprovementPanel && matchResult && (
            <div
              style={{
                gridColumn: '1 / -1',
                background: 'var(--bg-surface)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                borderRadius: 'var(--radius-lg)',
                padding: '16px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-main)' }}>
                    ATS Improvement Suggestions {matchResult.jobTitle ? `— ${matchResult.jobTitle}` : ''}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Weak sections &amp; missing keywords. Scores above update live using the exact same formula.
                  </div>
                </div>
                <button type="button" className="btn-ghost" style={{ height: '28px', fontSize: '12px' }} onClick={() => setShowImprovementPanel(false)}>
                  Close
                </button>
              </div>

              {/* Weak Sections */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {[
                  { name: 'Keywords', val: displayBuilderScore.keywords },
                  { name: 'Impact', val: displayBuilderScore.impact },
                  { name: 'Action Verbs', val: displayBuilderScore.actionVerbs },
                  { name: 'Format', val: displayBuilderScore.format }
                ]
                  .filter((p) => p.val < 75)
                  .map((p) => (
                    <span key={p.name} style={{ fontSize: '11.5px', padding: '4px 10px', borderRadius: '6px', background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.3)', color: 'var(--warn)' }}>
                      ⚠ Weak {p.name}: {p.val}%
                    </span>
                  ))}
              </div>

              {/* Missing Keywords with Add with AI */}
              {matchResult.missingSkills.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>
                    Missing Keywords ({matchResult.missingSkills.length})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {matchResult.missingSkills.map((skill) => {
                      const alreadyAdded = builderData.skills.some((s) => s.toLowerCase() === skill.toLowerCase()) || addedSkills.includes(skill)
                      return (
                        <div key={skill} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 8px', borderRadius: '999px', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', fontSize: '11.5px' }}>
                          <span style={{ color: alreadyAdded ? 'var(--safe)' : 'var(--text-main)' }}>
                            {alreadyAdded ? `✓ ${skill}` : skill}
                          </span>
                          {!alreadyAdded && (
                            <button
                              type="button"
                              className="btn-primary"
                              style={{ height: '20px', fontSize: '10.5px', padding: '0 7px' }}
                              onClick={() => {
                                setBuilderKwConfirm(skill)
                                setBuilderKwActive(null)
                                setBuilderKwOptions([])
                                setBuilderKwError('')
                              }}
                            >
                              + Add with AI
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {builderKwConfirm && (
                    <div style={{ background: 'var(--bg-subtle)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: '8px', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-main)' }}>
                        Confirm you have real experience with <strong>{builderKwConfirm}</strong> before generating lines:
                      </span>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button type="button" className="btn-primary" style={{ height: '28px', fontSize: '11.5px' }} onClick={() => handleBuilderGenerateKwOptions(builderKwConfirm)}>
                          Yes, Generate Options
                        </button>
                        <button type="button" className="btn-ghost" style={{ height: '28px', fontSize: '11.5px' }} onClick={() => setBuilderKwConfirm(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {builderKwLoading && (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '8px 10px', background: 'var(--bg-subtle)', borderRadius: '6px' }}>
                      Generating 2–3 line options for <strong>{builderKwActive}</strong>...
                    </div>
                  )}

                  {builderKwError && (
                    <div style={{ fontSize: '12px', color: 'var(--danger)', padding: '8px 10px', background: 'rgba(239,68,68,0.08)', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>{builderKwError}</span>
                      {builderKwActive && (
                        <button type="button" className="btn-secondary" style={{ height: '24px', fontSize: '11px' }} onClick={() => handleBuilderGenerateKwOptions(builderKwActive)}>
                          Retry
                        </button>
                      )}
                    </div>
                  )}

                  {!builderKwLoading && builderKwOptions.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '8px' }}>
                      {builderKwOptions.map((opt) => (
                        <div key={opt.id} style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', color: '#38bdf8' }}>
                              Section: {opt.section}
                            </span>
                            <span style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>{opt.reason}</span>
                          </div>
                          <textarea
                            rows={2}
                            value={builderKwDrafts[opt.id] ?? opt.line}
                            onChange={(e) => setBuilderKwDrafts((prev) => ({ ...prev, [opt.id]: e.target.value }))}
                            style={{ width: '100%', fontSize: '12px' }}
                          />
                          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn-primary"
                              style={{ height: '26px', fontSize: '11.5px', padding: '0 10px' }}
                              onClick={() => {
                                if (!builderKwActive) return
                                handleInsertKeywordLineIntoBoth(opt.section, builderKwDrafts[opt.id] ?? opt.line, builderKwActive)
                                setBuilderKwOptions([])
                                setBuilderKwActive(null)
                              }}
                            >
                              Insert into {opt.section}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Feature 1: AI Tailor Diff Review Panel */}
          {tailorOpen && (
            <div
              style={{
                gridColumn: '1 / -1',
                background: 'var(--bg-surface)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                borderRadius: 'var(--radius-lg)',
                padding: '16px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-main)' }}>
                    ✦ AI Tailor — Grammar, Action Verbs &amp; Role Alignment
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Review every suggestion Before vs After. Only accepted changes update your resume.
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  {tailorUndoStack.length > 0 && (
                    <button type="button" className="btn-secondary" style={{ height: '32px', fontSize: '12px' }} onClick={handleUndoTailor}>
                      ↶ Undo ({tailorUndoStack.length})
                    </button>
                  )}
                  {tailorChanges.some((c) => c.status === 'pending') && (
                    <button type="button" className="btn-primary" style={{ height: '32px', fontSize: '12px' }} onClick={handleAcceptAllTailor}>
                      ✓ Accept All
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: '32px', fontSize: '12px' }}
                    disabled={tailorLoading}
                    onClick={handleRunAiTailor}
                  >
                    {tailorLoading ? 'Analyzing...' : tailorChanges.length > 0 ? '↻ Re-run AI Tailor' : '✦ Generate Suggestions'}
                  </button>
                  <button type="button" className="btn-ghost" style={{ height: '32px', fontSize: '12px' }} onClick={() => setTailorOpen(false)}>
                    Close
                  </button>
                </div>
              </div>

              {/* Optional Target Role + Job Description Inputs */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-subtle)', marginBottom: '4px' }}>
                    Target Role (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Senior Full-Stack Engineer"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-subtle)', marginBottom: '4px' }}>
                    Target Job Description (Optional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Paste job description here to tailor phrasing (never invents unverified skills)..."
                    value={jobText}
                    onChange={(e) => setJobText(e.target.value)}
                  />
                </div>
              </div>

              {/* Loading / Error / Empty / Diff List */}
              {tailorLoading && (
                <div style={{ padding: '16px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)', background: 'var(--bg-subtle)', borderRadius: '8px' }}>
                  Reviewing grammar, tense, action verbs, and role alignment...
                </div>
              )}

              {!tailorLoading && tailorError && (
                <div style={{ padding: '12px 14px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12.5px', color: 'var(--danger)' }}>{tailorError}</span>
                  <button type="button" className="btn-secondary" style={{ height: '28px', fontSize: '12px' }} onClick={handleRunAiTailor}>
                    Retry
                  </button>
                </div>
              )}

              {!tailorLoading && !tailorError && tailorChanges.length === 0 && (
                <div style={{ padding: '14px', fontSize: '12.5px', color: 'var(--text-muted)', background: 'var(--bg-subtle)', borderRadius: '8px' }}>
                  Click <strong>Generate Suggestions</strong> above to inspect Before vs After improvements for your Summary, Experience, Projects, and Skills.
                </div>
              )}

              {!tailorLoading && tailorChanges.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '420px', overflowY: 'auto', paddingRight: '4px' }}>
                  {tailorChanges.map((ch) => {
                    const isEditing = editingChangeId === ch.id
                    const currentText = getCurrentTargetValue(builderData, ch.target)
                    const isOutdated = ch.status === 'outdated' || (ch.status === 'pending' && currentText !== ch.before.trim())

                    return (
                      <div
                        key={ch.id}
                        style={{
                          background: 'var(--bg-subtle)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '8px',
                          padding: '12px 14px',
                          opacity: ch.status === 'rejected' ? 0.55 : 1
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '12.5px', color: 'var(--text-main)' }}>{ch.target.label}</strong>
                            <span style={{ fontSize: '10.5px', padding: '2px 7px', borderRadius: '999px', background: 'rgba(56, 189, 248, 0.14)', color: '#38bdf8', textTransform: 'uppercase', fontWeight: 600 }}>
                              {ch.kind}
                            </span>
                            {isOutdated && (
                              <span style={{ fontSize: '10.5px', padding: '2px 7px', borderRadius: '999px', background: 'rgba(245, 158, 11, 0.16)', color: 'var(--warn)', fontWeight: 600 }}>
                                Outdated (field edited)
                              </span>
                            )}
                            {ch.status === 'accepted' && (
                              <span style={{ fontSize: '10.5px', padding: '2px 7px', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.16)', color: 'var(--safe)', fontWeight: 600 }}>
                                ✓ Accepted
                              </span>
                            )}
                            {ch.status === 'rejected' && (
                              <span style={{ fontSize: '10.5px', padding: '2px 7px', borderRadius: '999px', background: 'rgba(148, 163, 184, 0.16)', color: 'var(--text-subtle)', fontWeight: 600 }}>
                                Rejected
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {ch.status !== 'accepted' && !isOutdated && (
                              <button
                                type="button"
                                className="btn-primary"
                                style={{ height: '26px', fontSize: '11.5px', padding: '0 10px' }}
                                onClick={() => handleAcceptTailorChange(ch.id)}
                              >
                                Accept
                              </button>
                            )}
                            {ch.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  className="btn-secondary"
                                  style={{ height: '26px', fontSize: '11.5px', padding: '0 10px' }}
                                  onClick={() => {
                                    if (isEditing) {
                                      setTailorChanges((prev) =>
                                        prev.map((c) => (c.id === ch.id ? { ...c, after: editingChangeText } : c))
                                      )
                                      setEditingChangeId(null)
                                    } else {
                                      setEditingChangeId(ch.id)
                                      setEditingChangeText(ch.after)
                                    }
                                  }}
                                >
                                  {isEditing ? 'Save Edit' : 'Edit'}
                                </button>
                                <button
                                  type="button"
                                  className="btn-secondary"
                                  style={{ height: '26px', fontSize: '11.5px', padding: '0 10px' }}
                                  disabled={regeneratingId === ch.id}
                                  onClick={() => handleRegenerateTailorChange(ch)}
                                >
                                  {regeneratingId === ch.id ? '...' : 'Regenerate'}
                                </button>
                                <button
                                  type="button"
                                  className="btn-ghost"
                                  style={{ height: '26px', fontSize: '11.5px', padding: '0 8px' }}
                                  onClick={() => handleRejectTailorChange(ch.id)}
                                >
                                  Reject
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <div style={{ fontSize: '11.5px', color: 'var(--text-subtle)', marginBottom: '8px' }}>
                          Reason: {ch.reason}
                        </div>

                        {ch.warnings && ch.warnings.length > 0 && (
                          <div style={{ fontSize: '11.5px', color: 'var(--warn)', marginBottom: '8px' }}>
                            ⚠ {ch.warnings.join(' • ')}
                          </div>
                        )}

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', fontSize: '12px' }}>
                          <div style={{ background: 'rgba(239, 68, 68, 0.06)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '6px', padding: '8px 10px' }}>
                            <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--danger)', textTransform: 'uppercase', marginBottom: '4px' }}>Before</div>
                            <div style={{ color: 'var(--text-muted)', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>{ch.before || '(empty)'}</div>
                          </div>
                          <div style={{ background: 'rgba(16, 185, 129, 0.06)', border: '1px solid rgba(16, 185, 129, 0.22)', borderRadius: '6px', padding: '8px 10px' }}>
                            <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--safe)', textTransform: 'uppercase', marginBottom: '4px' }}>After</div>
                            {isEditing ? (
                              <textarea
                                rows={3}
                                value={editingChangeText}
                                onChange={(e) => setEditingChangeText(e.target.value)}
                                style={{ width: '100%', fontSize: '12px' }}
                              />
                            ) : (
                              <div style={{ color: 'var(--text-main)', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>{ch.after}</div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Left: Form Fields grouped by section (read-only when previewing locked Pro format) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'relative' }}>
            {isProFormatLocked && (
              <div
                style={{
                  background: 'var(--bg-surface)',
                  border: '1.5px solid var(--accent)',
                  borderRadius: 'var(--radius)',
                  padding: '12px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ fontSize: '12px', color: 'var(--text-main)', lineHeight: 1.45 }}>
                  <strong>Previewing &ldquo;{selectedTemplateMeta?.name}&rdquo; (Pro Format)</strong>
                  <div style={{ color: 'var(--text-muted)' }}>
                    Unlock via Razorpay (₹99 one-time) to edit fields &amp; export PDF in this format.
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ height: '32px', fontSize: '12px' }}
                  onClick={() => {
                    setUpgradeReason(`Unlock Premium (₹99 one-time) to edit and export "${selectedTemplateMeta?.name}".`)
                    setUpgradeModalOpen(true)
                  }}
                >
                  Unlock (₹99)
                </button>
              </div>
            )}

            <fieldset
              disabled={isProFormatLocked}
              style={{
                border: 'none',
                padding: 0,
                margin: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: '20px',
                opacity: isProFormatLocked ? 0.65 : 1
              }}
            >
            {/* 1. Personal & Contact Details */}
            <div className="builder-section-card">
              <button
                type="button"
                className="builder-collapse-btn"
                onClick={() => toggleSection('personal')}
                style={{ borderBottom: collapsedSections.personal ? 'none' : '1px solid var(--border)', paddingBottom: collapsedSections.personal ? 0 : '12px', marginBottom: collapsedSections.personal ? 0 : '16px' }}
              >
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 2px' }}>Personal Details</h3>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>Header and contact information</p>
                </div>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{collapsedSections.personal ? '▼ Expand' : '▲ Collapse'}</span>
              </button>

              {!collapsedSections.personal && (
              <>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <Field label="Full name" htmlFor="b-name">
                  <input
                    id="b-name"
                    type="text"
                    value={builderData.fullName}
                    onChange={(e) => setBuilderData(prev => ({ ...prev, fullName: e.target.value }))}
                  />
                </Field>
                <Field label="Professional title" htmlFor="b-title">
                  <input
                    id="b-title"
                    type="text"
                    value={builderData.title}
                    onChange={(e) => setBuilderData(prev => ({ ...prev, title: e.target.value }))}
                  />
                </Field>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <Field label="Email address" htmlFor="b-email">
                  <input
                    id="b-email"
                    type="email"
                    value={builderData.email}
                    onChange={(e) => setBuilderData(prev => ({ ...prev, email: e.target.value }))}
                  />
                </Field>
                <Field label="Phone number" htmlFor="b-phone">
                  <input
                    id="b-phone"
                    type="text"
                    value={builderData.phone}
                    onChange={(e) => setBuilderData(prev => ({ ...prev, phone: e.target.value }))}
                  />
                </Field>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <Field label="Location" htmlFor="b-loc">
                  <input
                    id="b-loc"
                    type="text"
                    value={builderData.location}
                    onChange={(e) => setBuilderData(prev => ({ ...prev, location: e.target.value }))}
                  />
                </Field>
                <Field label="Portfolio / LinkedIn URL" htmlFor="b-web">
                  <input
                    id="b-web"
                    type="text"
                    value={builderData.website}
                    onChange={(e) => setBuilderData(prev => ({ ...prev, website: e.target.value }))}
                  />
                </Field>
              </div>

              <Field label="Professional summary" htmlFor="b-summary" helperText="A concise 2-3 sentence overview of your career impact">
                <textarea
                  id="b-summary"
                  rows={3}
                  value={builderData.summary}
                  onChange={(e) => setBuilderData(prev => ({ ...prev, summary: e.target.value }))}
                />
                {renderSuggestBox(
                  'summary',
                  builderData.summary,
                  `Skills: ${builderData.skills.join(', ')}`,
                  (opt) => setBuilderData(prev => ({ ...prev, summary: prev.summary ? `${prev.summary.trim()} ${opt}` : opt }))
                )}
              </Field>
              </>
              )}
            </div>

            {/* 2. Technical Skills */}
            <div className="builder-section-card">
              <button
                type="button"
                className="builder-collapse-btn"
                onClick={() => toggleSection('skills')}
                style={{ borderBottom: collapsedSections.skills ? 'none' : '1px solid var(--border)', paddingBottom: collapsedSections.skills ? 0 : '12px', marginBottom: collapsedSections.skills ? 0 : '16px' }}
              >
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 2px' }}>Skills ({builderData.skills.length})</h3>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>Core technical proficiencies and keywords</p>
                </div>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{collapsedSections.skills ? '▼ Expand' : '▲ Collapse'}</span>
              </button>
              {!collapsedSections.skills && (
              <>
              <Field label="Add new skill">
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="e.g. TypeScript, Docker, PostgreSQL..."
                    value={newSkillInput}
                    onChange={(e) => setNewSkillInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddCustomSkill(); } }}
                  />
                  <button type="button" className="btn-secondary" onClick={handleAddCustomSkill}>
                    Add
                  </button>
                </div>
                {renderSuggestBox(
                  'skills',
                  builderData.skills.join(', '),
                  builderData.summary,
                  (opt) => {
                    const newOnes = opt.split(',').map(s => s.trim()).filter(Boolean)
                    setBuilderData(prev => ({
                      ...prev,
                      skills: Array.from(new Set([...prev.skills, ...newOnes]))
                    }))
                  }
                )}
              </Field>

              <div className="skill-chips-wrap">
                {builderData.skills.map((skill) => (
                  <span key={skill} className="skill-chip">
                    <span>{skill}</span>
                    <button type="button" onClick={() => handleRemoveSkill(skill)} title="Remove skill">✕</button>
                  </span>
                ))}
              </div>
              </>
              )}
            </div>

            {/* 3. Work Experience */}
            <div className="builder-section-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: collapsedSections.experience ? 'none' : '1px solid var(--border)', paddingBottom: collapsedSections.experience ? 0 : '12px', marginBottom: collapsedSections.experience ? 0 : '16px', gap: '12px' }}>
                <button
                  type="button"
                  className="builder-collapse-btn"
                  onClick={() => toggleSection('experience')}
                >
                  <div>
                    <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 2px' }}>Work Experience ({builderData.experience.length})</h3>
                    <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>Prior roles, achievements, and responsibilities</p>
                  </div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginRight: '8px' }}>{collapsedSections.experience ? '▼' : '▲'}</span>
                </button>
                <button type="button" className="btn-secondary" style={{ height: '30px', fontSize: '12px' }} onClick={handleAddRole}>
                  + Add role
                </button>
              </div>

              {!collapsedSections.experience && builderData.experience.map((exp, idx) => (
                <div key={idx} style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius)', padding: '16px', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-subtle)' }}>ROLE #{idx + 1}</span>
                    {builderData.experience.length > 1 && (
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ height: '24px', fontSize: '12px', padding: '0 6px', color: 'var(--danger)' }}
                        onClick={() => handleRemoveRole(idx)}
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <Field label="Company name">
                      <input
                        type="text"
                        placeholder="e.g. CloudScale Inc."
                        value={exp.company}
                        onChange={(e) => {
                          const updated = [...builderData.experience]
                          updated[idx].company = e.target.value
                          setBuilderData(prev => ({ ...prev, experience: updated }))
                        }}
                      />
                    </Field>
                    <Field label="Location (Optional)">
                      <input
                        type="text"
                        placeholder="e.g. Gurugram, Haryana"
                        value={exp.location ?? ''}
                        onChange={(e) => {
                          const updated = [...builderData.experience]
                          updated[idx].location = e.target.value
                          setBuilderData(prev => ({ ...prev, experience: updated }))
                        }}
                      />
                    </Field>
                  </div>

                  <Field label="Job title">
                    <input
                      type="text"
                      placeholder="e.g. Senior Software Engineer"
                      value={exp.role}
                      onChange={(e) => {
                        const updated = [...builderData.experience]
                        updated[idx].role = e.target.value
                        setBuilderData(prev => ({ ...prev, experience: updated }))
                      }}
                    />
                  </Field>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <Field label="Start Date">
                      <input
                        type="text"
                        placeholder="e.g. 2022"
                        value={exp.startDate ?? ''}
                        onChange={(e) => {
                          const updated = [...builderData.experience]
                          updated[idx].startDate = e.target.value
                          updated[idx].duration = [e.target.value, updated[idx].endDate].filter(Boolean).join(' - ')
                          setBuilderData(prev => ({ ...prev, experience: updated }))
                        }}
                      />
                    </Field>
                    <Field label="End Date">
                      <input
                        type="text"
                        placeholder="e.g. Present"
                        value={exp.endDate ?? ''}
                        onChange={(e) => {
                          const updated = [...builderData.experience]
                          updated[idx].endDate = e.target.value
                          updated[idx].duration = [updated[idx].startDate, e.target.value].filter(Boolean).join(' - ')
                          setBuilderData(prev => ({ ...prev, experience: updated }))
                        }}
                      />
                    </Field>
                  </div>

                  <Field label="Key achievements & bullet points" helperText="Include measurable metrics and action verbs">
                    <textarea
                      rows={3}
                      placeholder="• Architected microservices handling 1.2M daily active requests..."
                      value={exp.description}
                      onChange={(e) => {
                        const updated = [...builderData.experience]
                        updated[idx].description = e.target.value
                        setBuilderData(prev => ({ ...prev, experience: updated }))
                      }}
                    />
                    {renderSuggestBox(
                      'experience',
                      exp.description,
                      `Role: ${exp.role} at ${exp.company}`,
                      (opt) => {
                        const updated = [...builderData.experience]
                        const cur = updated[idx].description.trim()
                        updated[idx].description = cur ? `${cur}\n• ${opt}` : `• ${opt}`
                        setBuilderData(prev => ({ ...prev, experience: updated }))
                      },
                      idx
                    )}
                  </Field>
                </div>
              ))}
            </div>

            {/* 4. Education */}
            <div className="builder-section-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: collapsedSections.education ? 'none' : '1px solid var(--border)', paddingBottom: collapsedSections.education ? 0 : '12px', marginBottom: collapsedSections.education ? 0 : '16px', gap: '12px' }}>
                <button
                  type="button"
                  className="builder-collapse-btn"
                  onClick={() => toggleSection('education')}
                >
                  <div>
                    <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 2px' }}>Education ({builderData.education.length})</h3>
                    <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>Academic credentials and graduation years</p>
                  </div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginRight: '8px' }}>{collapsedSections.education ? '▼' : '▲'}</span>
                </button>
                <button type="button" className="btn-secondary" style={{ height: '30px', fontSize: '12px' }} onClick={handleAddEducation}>
                  + Add education
                </button>
              </div>

              {!collapsedSections.education && builderData.education.map((edu, idx) => (
                <div key={idx} style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius)', padding: '16px', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-subtle)' }}>ENTRY #{idx + 1}</span>
                    {builderData.education.length > 1 && (
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ height: '24px', fontSize: '12px', padding: '0 6px', color: 'var(--danger)' }}
                        onClick={() => handleRemoveEducation(idx)}
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <Field label="Institution / University">
                      <input
                        type="text"
                        placeholder="e.g. University of Texas at Austin"
                        value={edu.institution}
                        onChange={(e) => {
                          const updated = [...builderData.education]
                          updated[idx].institution = e.target.value
                          setBuilderData(prev => ({ ...prev, education: updated }))
                        }}
                      />
                    </Field>
                    <Field label="Degree">
                      <input
                        type="text"
                        placeholder="e.g. B.S. in Computer Science"
                        value={edu.degree}
                        onChange={(e) => {
                          const updated = [...builderData.education]
                          updated[idx].degree = e.target.value
                          setBuilderData(prev => ({ ...prev, education: updated }))
                        }}
                      />
                    </Field>
                  </div>

                  <Field label="Graduation year">
                    <input
                      type="text"
                      placeholder="e.g. 2019"
                      value={edu.year}
                      onChange={(e) => {
                        const updated = [...builderData.education]
                        updated[idx].year = e.target.value
                        setBuilderData(prev => ({ ...prev, education: updated }))
                      }}
                    />
                  </Field>
                </div>
              ))}
            </div>

            {/* 5. Projects */}
            <div className="builder-section-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '12px', marginBottom: '16px', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 2px' }}>Projects ({builderData.projects.length})</h3>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>Key personal, academic, or production projects</p>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ height: '30px', fontSize: '12px' }}
                  onClick={() => setBuilderData(prev => ({ ...prev, projects: [...prev.projects, { name: '', tech: '', description: '' }] }))}
                >
                  + Add project
                </button>
              </div>

              {builderData.projects.map((proj, idx) => (
                <div key={idx} style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius)', padding: '16px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-subtle)' }}>PROJECT #{idx + 1}</span>
                    {builderData.projects.length > 1 && (
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ height: '24px', fontSize: '12px', padding: '0 6px', color: 'var(--danger)' }}
                        onClick={() => setBuilderData(prev => ({ ...prev, projects: prev.projects.filter((_, i) => i !== idx) }))}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <Field label="Project name">
                      <input
                        type="text"
                        placeholder="e.g. Real-time Fraud Detector"
                        value={proj.name}
                        onChange={(e) => {
                          const updated = [...builderData.projects]
                          updated[idx].name = e.target.value
                          setBuilderData(prev => ({ ...prev, projects: updated }))
                        }}
                      />
                    </Field>
                    <Field label="Tech stack">
                      <input
                        type="text"
                        placeholder="e.g. React, FastAPI, PostgreSQL"
                        value={proj.tech}
                        onChange={(e) => {
                          const updated = [...builderData.projects]
                          updated[idx].tech = e.target.value
                          setBuilderData(prev => ({ ...prev, projects: updated }))
                        }}
                      />
                    </Field>
                  </div>
                  <Field label="Description & impact">
                    <textarea
                      rows={2}
                      placeholder="Built and deployed..."
                      value={proj.description}
                      onChange={(e) => {
                        const updated = [...builderData.projects]
                        updated[idx].description = e.target.value
                        setBuilderData(prev => ({ ...prev, projects: updated }))
                      }}
                    />
                    {renderSuggestBox(
                      'projects',
                      proj.description,
                      `Project: ${proj.name} (${proj.tech})`,
                      (opt) => {
                        const updated = [...builderData.projects]
                        const cur = updated[idx].description.trim()
                        updated[idx].description = cur ? `${cur}\n• ${opt}` : opt
                        setBuilderData(prev => ({ ...prev, projects: updated }))
                      },
                      idx
                    )}
                  </Field>
                </div>
              ))}
            </div>

            {/* 6. Achievements & Awards */}
            <div className="builder-section-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '12px', marginBottom: '16px', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 2px' }}>
                    Achievements ({(builderData.achievements || []).length})
                  </h3>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>Awards, hackathon wins, honors, or measurable milestones</p>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ height: '30px', fontSize: '12px' }}
                  onClick={() => setBuilderData(prev => ({ ...prev, achievements: [...(prev.achievements || []), ''] }))}
                >
                  + Add achievement
                </button>
              </div>

              {(builderData.achievements || []).map((ach, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
                  <input
                    type="text"
                    placeholder="e.g. Winner of Smart India Hackathon among [N] teams..."
                    value={ach}
                    onChange={(e) => {
                      const updated = [...(builderData.achievements || [])]
                      updated[idx] = e.target.value
                      setBuilderData(prev => ({ ...prev, achievements: updated }))
                    }}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ height: '32px', fontSize: '12px', padding: '0 8px', color: 'var(--danger)' }}
                    onClick={() => setBuilderData(prev => ({ ...prev, achievements: (prev.achievements || []).filter((_, i) => i !== idx) }))}
                  >
                    ✕
                  </button>
                </div>
              ))}

              {renderSuggestBox(
                'achievements',
                (builderData.achievements || []).join('\n'),
                `${builderData.title || ''} | ${builderData.skills.join(', ')}`,
                (opt) => setBuilderData(prev => ({ ...prev, achievements: [...(prev.achievements || []).filter(Boolean), opt] }))
              )}
            </div>
            </fieldset>
          </div>

          {/* Right: Sticky Original PDF Editor or Template Gallery + Paper Preview */}
          <div className="builder-sticky-preview">
            {resumeFileUrl && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                <button
                  type="button"
                  className={builderPreviewMode === 'original_pdf' ? 'btn-primary' : 'btn-secondary'}
                  style={{ height: '32px', fontSize: '12px', padding: '0 12px' }}
                  onClick={() => setBuilderPreviewMode('original_pdf')}
                >
                  📑 Edit Original PDF
                </button>
                <button
                  type="button"
                  className={builderPreviewMode === 'template' ? 'btn-primary' : 'btn-secondary'}
                  style={{ height: '32px', fontSize: '12px', padding: '0 12px' }}
                  onClick={() => setBuilderPreviewMode('template')}
                >
                  📄 Template Preview
                </button>
              </div>
            )}

            {resumeFileUrl && builderPreviewMode === 'original_pdf' ? (
              <InteractivePdfViewer
                fileUrl={resumeFileUrl}
                fileName={resumeFileName}
                highlightRegex={builderHighlightRegex}
                tokenMap={builderTokenMap}
                resumeText={resumeText}
                fieldReplacements={builderFieldReplacements}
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
                  syncResumeTextToBuilder(updated)
                  return updated
                }}
                onRecalculate={(updatedText?: string) => handleRunMatch(undefined, updatedText)}
              />
            ) : (
              <>
                <TemplateGallery
                  selectedTemplate={selectedTemplate}
                  selectedAccent={selectedAccent}
                  paperSize={paperSize}
                  resumeTier={resumeTier}
                  onSelectTemplate={handleSelectTemplate}
                  onSelectAccent={setSelectedAccent}
                  onSelectPaperSize={setPaperSize}
                />

                {builderPlaceholders.length > 0 && (
                  <div
                    style={{
                      background: 'rgba(245, 158, 11, 0.1)',
                      border: '1px solid rgba(245, 158, 11, 0.35)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      fontSize: '12px',
                      color: 'var(--warn)',
                      lineHeight: 1.45
                    }}
                  >
                    <strong>⚠ Placeholder(s) detected:</strong> Replace {builderPlaceholders.join(', ')} with your real metrics (or remove them) before exporting to PDF. Placeholders are excluded from your ATS Impact score.
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Active: <strong style={{ color: 'var(--text-main)' }}>{selectedTemplateMeta?.name}</strong> ({paperSize})
                  </span>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={builderPlaceholders.length > 0}
                    onClick={() => {
                      if (isProFormatLocked) {
                        setUpgradeReason(`Subscribe (₹99 one-time) to export "${selectedTemplateMeta?.name}" as PDF.`)
                        setUpgradeModalOpen(true)
                        return
                      }
                      handlePrintResume()
                    }}
                  >
                    <IconPrinter size={14} />
                    <span>
                      {builderPlaceholders.length > 0
                        ? '⚠ Replace [X%] Placeholders to Export'
                        : isProFormatLocked
                        ? '🔒 Unlock ₹99 to Export PDF'
                        : `Print / Save ${paperSize} PDF`}
                    </span>
                  </button>
                </div>

                <ResumeTemplateSheet
                  id="active-printable-resume-sheet"
                  data={builderData}
                  templateId={selectedTemplate}
                  accentHex={selectedAccent}
                  paperSize={paperSize}
                  isWatermarked={isProFormatLocked}
                />
              </>
            )}

            {/* ATS Readability Estimate */}
            <div style={{ marginTop: '12px' }}>
              <MultiAtsSimulator
                overallScore={displayBuilderScore.overall}
                matchedSkillsCount={matchResult ? matchResult.stats.totalMatchedSkills : builderData.skills.length}
                totalSkillsCount={matchResult ? matchResult.stats.totalJdSkillsRequired : Math.max(builderData.skills.length, 10)}
                hasMetrics={unifiedBuilderScore.metricsFound.length > 0}
                hasLinks={Boolean(builderData.website || builderData.email)}
                wordCount={displayBuilderScore.wordCount}
                weakVerbsCount={unifiedBuilderScore.weakVerbsFound.length}
              />
            </div>
          </div>
        </div>
      )}
        </motion.div>
      </AnimatePresence>

      <ResumeUpgradeModal
        isOpen={upgradeModalOpen}
        token={token}
        isPremium={isPremium}
        reason={upgradeReason}
        onClose={() => setUpgradeModalOpen(false)}
        onUnlocked={handlePremiumUnlocked}
      />
    </PageContainer>
  )
}