import { useState, useRef } from 'react'
import type { CompanyVerification, DomainIntel, InputType, PresetJob, ScanFormState } from '../types'
import { analyzeDomain, verifyCompany } from '../lib/api'
import { parseDocumentText } from '../lib/documentParser'
import { useCyclingPlaceholder } from '../lib/useCyclingPlaceholder'
import { IconSearch } from './Icons'

type ScanFormProps = {
  form: ScanFormState
  loading: boolean
  scanError: string
  token: string
  onFormChange: React.Dispatch<React.SetStateAction<ScanFormState>>
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
}

const inputTypes: Array<{ label: string; value: InputType }> = [
  { label: 'Paste Text', value: 'text' },
  { label: 'Upload Document', value: 'pdf' }
]

const samplePresets: PresetJob[] = [
  {
    title: 'Standard Job',
    badge: 'Safe',
    description: 'Corporate engineering role with standard compensation and responsibilities.',
    text: `Job Title: Senior Full-Stack Engineer\nCompany: CloudScale Technologies Inc.\nLocation: Austin, TX (Hybrid)\n\nResponsibilities:\n- Design, build, and deploy reliable TypeScript, Node.js, and React web applications.\n- Collaborate with product managers, UX designers, and engineers.\n\nRequirements:\n- 5+ years of experience with React, TypeScript, and modern Node.js.\n- Bachelor's degree in CS or equivalent experience.\n\nCompensation: $145,000 - $175,000/year + equity + full benefits.`,
    hasCompanyLogo: 1, hasQuestions: 1, telecommuting: 0, salaryRangePresent: 1
  },
  {
    title: 'Wire Transfer Scam',
    badge: 'Risky',
    description: 'Advance fee / cashier check scam via Western Union.',
    text: `Job Title: Remote Administrative Assistant\nSalary: $45.00/hour ($3,600 Weekly Guaranteed)\n\nURGENT OPENING! No prior experience or degree required! High income guaranteed!\n\nHOW TO START TODAY:\nYou will be required to send a refundable registration fee of $250 via Western Union or wire transfer.\nOnce the transfer receipt is received via Telegram, a cashier's check of $3,500 will be mailed to you.`,
    hasCompanyLogo: 0, hasQuestions: 0, telecommuting: 1, salaryRangePresent: 1
  },
  {
    title: 'Telegram Trap',
    badge: 'Risky',
    description: 'Work from home scam recruiting exclusively on Telegram.',
    text: `Job Title: VIP Online Data Entry & Typist\nEarn $800 - $1,200 Daily from home!\n\nNo interview needed! Instant hiring for all candidates aged 18+.\nJust work 2 hours a day and earn massive guaranteed daily income.\n\nContact our HR manager exclusively on Telegram at @GlobalWealthRecruiter.\nYou must purchase our proprietary data submission key software for $99 before starting.`,
    hasCompanyLogo: 0, hasQuestions: 0, telecommuting: 1, salaryRangePresent: 0
  }
]

export const ScanForm = ({ form, loading, scanError, token, onFormChange, onSubmit }: ScanFormProps) => {
  const [showVerifyPanel, setShowVerifyPanel] = useState(false)
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null)
  const [fileParsing, setFileParsing] = useState(false)
  const [extractNotice, setExtractNotice] = useState('')
  const [validationError, setValidationError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const roleCycling = useCyclingPlaceholder([
    'e.g. Senior Full-Stack Engineer',
    'e.g. Remote Administrative Coordinator',
    'e.g. Data Entry Specialist',
    'e.g. Product Designer'
  ])

  const companyCycling = useCyclingPlaceholder([
    'e.g. CloudScale Technologies Inc.',
    'e.g. Stripe, Google, Acme Corp',
    'e.g. Apex Global Logistics',
    'e.g. Linear Labs'
  ])

  const jdCycling = useCyclingPlaceholder([
    'Paste the full job posting, email invitation, or contract details...',
    'e.g. URGENT OPENING! Earn $3,500 weekly guaranteed. Send $250 registration fee via Western Union...',
    'e.g. VIP Online Typist! Instant hiring. Contact HR manager exclusively on Telegram @Recruiter...',
    'e.g. Responsibilities: Design and deploy reliable web applications with React and Node.js...'
  ])

  // Company / Domain optional checks
  const [verifyingCompany, setVerifyingCompany] = useState(false)
  const [companyResult, setCompanyResult] = useState<CompanyVerification | null>(null)
  const [companyError, setCompanyError] = useState('')

  const [analyzingDomain, setAnalyzingDomain] = useState(false)
  const [domainResult, setDomainResult] = useState<DomainIntel | null>(null)
  const [domainError, setDomainError] = useState('')

  const setField = <Key extends keyof ScanFormState>(key: Key, value: ScanFormState[Key]) => {
    onFormChange((current) => ({ ...current, [key]: value }))
    if (validationError) setValidationError('')
  }

  const handleApplyPreset = (preset: PresetJob) => {
    let pTitle = 'Senior Full-Stack Engineer'
    let pCompany = 'CloudScale Technologies Inc.'
    if (preset.title.includes('Wire Transfer')) {
      pTitle = 'Remote Administrative Assistant'
      pCompany = 'Apex Global Logistics'
    } else if (preset.title.includes('Telegram')) {
      pTitle = 'VIP Online Data Entry & Typist'
      pCompany = 'Nexus Media Group'
    }

    onFormChange({
      inputText: preset.text,
      inputType: 'text',
      jobTitle: pTitle,
      companyName: pCompany,
      hasCompanyLogo: preset.hasCompanyLogo,
      hasQuestions: preset.hasQuestions,
      telecommuting: preset.telecommuting,
      salaryRangePresent: preset.salaryRangePresent
    })
    setValidationError('')
    setExtractNotice('')
    setUploadedFileName(null)
  }

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setValidationError('')

    const title = (form.jobTitle || '').trim()
    const company = (form.companyName || '').trim()
    const text = (form.inputText || '').trim()

    if (!title || !company) {
      setValidationError('Job Title and Company Name are both required to run analysis.')
      return
    }
    if (!text || text.length < 20) {
      setValidationError('Please enter at least 20 characters of job description text or upload a document.')
      return
    }

    onSubmit(e)
  }

  const processUploadedFile = async (file: File) => {
    if (!file) return
    setFileParsing(true)
    setUploadedFileName(file.name)
    setExtractNotice('')

    try {
      const extracted = await parseDocumentText(file, token)
      const clean = extracted.slice(0, 20000)
      setField('inputText', clean)
      setExtractNotice(`Extracted text from ${file.name}`)
    } catch (err) {
      setExtractNotice(err instanceof Error ? err.message : 'Could not parse document. Please paste text directly.')
    } finally {
      setFileParsing(false)
    }
  }

  const handleVerifyCompany = async () => {
    if (!form.companyName?.trim()) {
      setCompanyError('Please enter a company name.')
      return
    }
    setVerifyingCompany(true)
    setCompanyError('')
    setCompanyResult(null)
    try {
      const res = await verifyCompany(token, form.companyName.trim(), form.companyWebsite?.trim() || '')
      setCompanyResult(res)
    } catch (err) {
      setCompanyError(err instanceof Error ? err.message : 'Verification failed.')
    } finally {
      setVerifyingCompany(false)
    }
  }

  const handleAnalyzeDomain = async () => {
    if (!form.recruiterEmail?.trim()) {
      setDomainError('Please enter a recruiter email or domain.')
      return
    }
    setAnalyzingDomain(true)
    setDomainError('')
    setDomainResult(null)
    try {
      const res = await analyzeDomain(token, form.recruiterEmail.trim())
      setDomainResult(res)
    } catch (err) {
      setDomainError(err instanceof Error ? err.message : 'Domain analysis failed.')
    } finally {
      setAnalyzingDomain(false)
    }
  }

  return (
    <form className="scanner-form-card" onSubmit={handleFormSubmit}>
      {/* ── Mode selector sub-tabs ── */}
      <div className="form-tabs">
        {inputTypes.map((type) => (
          <button
            key={type.value}
            type="button"
            className={`form-tab-btn ${form.inputType === type.value ? 'active' : ''}`}
            onClick={() => setField('inputType', type.value)}
          >
            {type.label}
          </button>
        ))}
      </div>

      {/* ── Sample Presets Row ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>Sample:</span>
        {samplePresets.map((preset) => (
          <button
            key={preset.title}
            type="button"
            className="preset-chip"
            onClick={() => handleApplyPreset(preset)}
          >
            {preset.title}
          </button>
        ))}
        {form.inputText && (
          <button
            type="button"
            className="btn-ghost"
            style={{ height: '26px', fontSize: '12px', padding: '0 6px', marginLeft: 'auto' }}
            onClick={() => {
              setField('inputText', '')
              setUploadedFileName(null)
              setExtractNotice('')
            }}
          >
            Clear
          </button>
        )}
      </div>

      {/* ── Role and Company Inputs ── */}
      <div className="form-row">
        <div className="field-group">
          <label htmlFor="job-title-input">Job title *</label>
          <input
            id="job-title-input"
            type="text"
            placeholder={roleCycling.placeholder}
            onFocus={roleCycling.onFocus}
            onBlur={roleCycling.onBlur}
            value={form.jobTitle ?? ''}
            onChange={(e) => setField('jobTitle', e.target.value)}
          />
        </div>
        <div className="field-group">
          <label htmlFor="company-name-input">Company name *</label>
          <input
            id="company-name-input"
            type="text"
            placeholder={companyCycling.placeholder}
            onFocus={companyCycling.onFocus}
            onBlur={companyCycling.onBlur}
            value={form.companyName ?? ''}
            onChange={(e) => setField('companyName', e.target.value)}
          />
        </div>
      </div>

      {/* ── Document Upload Mode ── */}
      {form.inputType === 'pdf' && (
        <div
          style={{
            border: '1px dashed var(--border)',
            borderRadius: 'var(--radius)',
            padding: '24px',
            textAlign: 'center',
            marginBottom: '16px',
            cursor: 'pointer',
            backgroundColor: 'var(--bg-subtle)'
          }}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.txt"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files?.[0]) processUploadedFile(e.target.files[0])
            }}
          />
          <p style={{ fontSize: '13px', color: 'var(--text-main)', margin: '0 0 4px' }}>
            {uploadedFileName || 'Choose a document or drag and drop'}
          </p>
          <small>PDF, DOCX, or TXT up to 10MB</small>
        </div>
      )}

      {/* ── Job Description Textarea ── */}
      <div className="field-group">
        <label htmlFor="job-desc-input">
          {form.inputType === 'pdf' ? 'Extracted text' : 'Job description or offer letter *'}
        </label>
        <textarea
          id="job-desc-input"
          rows={7}
          placeholder={jdCycling.placeholder}
          onFocus={jdCycling.onFocus}
          onBlur={jdCycling.onBlur}
          value={form.inputText}
          onChange={(e) => setField('inputText', e.target.value)}
        />
        {extractNotice && (
          <p style={{ fontSize: '12px', color: 'var(--safe)', marginTop: '4px' }}>
            {extractNotice}
          </p>
        )}
      </div>

      {/* ── Optional Domain Verification Toggle ── */}
      <div style={{ marginBottom: '16px' }}>
        <button
          type="button"
          className="btn-ghost"
          style={{ fontSize: '12px', padding: '4px 0', color: 'var(--text-muted)' }}
          onClick={() => setShowVerifyPanel((v) => !v)}
        >
          {showVerifyPanel ? '− Hide domain verification' : '+ Optional company & domain verification'}
        </button>

        {showVerifyPanel && (
          <div style={{ marginTop: '12px', padding: '12px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius)', border: '1px solid var(--border-subtle)' }}>
            <div className="form-row">
              <div className="field-group">
                <label>Company domain</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    placeholder="e.g. acme.com"
                    value={form.companyWebsite || ''}
                    onChange={(e) => setField('companyWebsite', e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: '38px' }}
                    disabled={verifyingCompany}
                    onClick={handleVerifyCompany}
                  >
                    {verifyingCompany ? '...' : 'Check'}
                  </button>
                </div>
                {companyError && <small style={{ color: 'var(--danger)' }}>{companyError}</small>}
                {companyResult && (
                  <small style={{ color: companyResult.riskLevel === 'high' ? 'var(--danger)' : 'var(--safe)' }}>
                    Domain {companyResult.domainExists ? 'active' : 'not found'} ({companyResult.riskLevel} risk)
                  </small>
                )}
              </div>

              <div className="field-group">
                <label>Recruiter email</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    placeholder="e.g. recruiter@acme.com"
                    value={form.recruiterEmail || ''}
                    onChange={(e) => setField('recruiterEmail', e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: '38px' }}
                    disabled={analyzingDomain}
                    onClick={handleAnalyzeDomain}
                  >
                    {analyzingDomain ? '...' : 'Inspect'}
                  </button>
                </div>
                {domainError && <small style={{ color: 'var(--danger)' }}>{domainError}</small>}
                {domainResult && (
                  <small style={{ color: domainResult.riskLevel === 'high' ? 'var(--danger)' : 'var(--safe)' }}>
                    MX {domainResult.hasMxRecords ? 'configured' : 'missing'} ({domainResult.riskLevel} risk)
                  </small>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Error & Validation Messages ── */}
      {validationError && (
        <div className="notice error" style={{ marginBottom: '14px' }}>
          {validationError}
        </div>
      )}
      {scanError && (
        <div className="notice error" style={{ marginBottom: '14px' }}>
          {scanError}
        </div>
      )}

      {/* ── Submit Button ── */}
      <button
        type="submit"
        className="btn-primary"
        style={{ width: '100%' }}
        disabled={loading || fileParsing}
      >
        {loading ? (
          <span>Analyzing posting...</span>
        ) : (
          <>
            <IconSearch size={15} />
            <span>Scan job posting</span>
          </>
        )}
      </button>
    </form>
  )
}
