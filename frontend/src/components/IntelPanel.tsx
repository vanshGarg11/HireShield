import { useState, useEffect } from 'react'
import type { CompanyVerification, DomainIntel } from '../types'
import { verifyCompany, analyzeDomain } from '../lib/api'
import { PageContainer } from './ui/PageContainer'
import { PageHeader } from './ui/PageHeader'
import { StaggerContainer, StaggerItem, TypewriterText } from './ui/MotionPrimitives'
import { useCyclingPlaceholder } from '../lib/useCyclingPlaceholder'
import { IconGlobe, IconMail, IconShield, IconHistory } from './Icons'

type IntelPanelProps = {
  token: string
}

type RecentLookup = {
  id: string
  query: string
  type: 'company' | 'domain'
  timestamp: string
  status: 'safe' | 'caution' | 'high'
}

const WHAT_WE_CHECK = [
  {
    title: 'DNS resolution',
    desc: 'Confirms the target host maps to active nameservers and responds to valid network queries.'
  },
  {
    title: 'SSL certificate',
    desc: 'Verifies TLS encryption validity and checks issuer authenticity to prevent man-in-the-middle attacks.'
  },
  {
    title: 'Domain age',
    desc: 'Checks registration tenure; domains registered fewer than 30 days ago present elevated scam frequency.'
  },
  {
    title: 'MX records',
    desc: 'Validates mail exchange server routing to ensure the recruiter domain can legitimately exchange corporate email.'
  },
  {
    title: 'Lookalike detection',
    desc: 'Scans for homoglyphs, typosquatting variants, and deceptive brand hyphenations (e.g., google-careers.com).'
  }
]

export const IntelPanel = ({ token }: IntelPanelProps) => {
  // Company verification state
  const [companyName, setCompanyName] = useState('')
  const [companyWebsite, setCompanyWebsite] = useState('')
  const [verifyingCompany, setVerifyingCompany] = useState(false)
  const [companyResult, setCompanyResult] = useState<CompanyVerification | null>(null)
  const [companyError, setCompanyError] = useState('')

  // Domain intelligence state
  const [recruiterEmail, setRecruiterEmail] = useState('')
  const [analyzingDomain, setAnalyzingDomain] = useState(false)
  const [domainResult, setDomainResult] = useState<DomainIntel | null>(null)
  const [domainError, setDomainError] = useState('')

  // Track recent lookups
  const [recentLookups, setRecentLookups] = useState<RecentLookup[]>(() => {
    try {
      const saved = localStorage.getItem('hireshield-intel-lookups')
      return saved ? JSON.parse(saved) : [
        { id: '1', query: 'stripe.com', type: 'domain', timestamp: 'Recent', status: 'safe' },
        { id: '2', query: 'cloudscale-careers.net', type: 'domain', timestamp: 'Recent', status: 'high' }
      ]
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('hireshield-intel-lookups', JSON.stringify(recentLookups.slice(0, 8)))
    } catch {}
  }, [recentLookups])

  const companyCycling = useCyclingPlaceholder([
    'e.g. Acme Corp',
    'e.g. CloudScale Technologies Inc.',
    'e.g. Stripe, Inc.',
    'e.g. Apex Global Logistics'
  ])

  const domainCycling = useCyclingPlaceholder([
    'e.g. hr@company.com or company.com',
    'e.g. recruiter@google-careers-portal.net',
    'e.g. talent@amazon.com',
    'e.g. interviews@western-union-jobs.com'
  ])

  const handleVerifyCompany = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!companyName.trim() && !companyWebsite.trim()) {
      setCompanyError('Please enter a company name or website domain.')
      return
    }
    setVerifyingCompany(true)
    setCompanyError('')
    setCompanyResult(null)
    try {
      const res = await verifyCompany(token, companyName.trim(), companyWebsite.trim())
      setCompanyResult(res)
      const status: 'safe' | 'caution' | 'high' = res.riskLevel === 'high' ? 'high' : res.riskLevel === 'medium' ? 'caution' : 'safe'
      setRecentLookups((prev) => [
        {
          id: String(Date.now()),
          query: companyWebsite.trim() || companyName.trim(),
          type: 'company' as const,
          timestamp: 'Just now',
          status
        },
        ...prev.filter(p => p.query !== (companyWebsite.trim() || companyName.trim()))
      ].slice(0, 6))
    } catch (err) {
      setCompanyError(err instanceof Error ? err.message : 'Company verification failed.')
    } finally {
      setVerifyingCompany(false)
    }
  }

  const handleAnalyzeDomain = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!recruiterEmail.trim()) {
      setDomainError('Please enter a recruiter email address or domain.')
      return
    }
    setAnalyzingDomain(true)
    setDomainError('')
    setDomainResult(null)
    try {
      const res = await analyzeDomain(token, recruiterEmail.trim())
      setDomainResult(res)
      const status: 'safe' | 'caution' | 'high' = res.riskLevel === 'high' ? 'high' : res.riskLevel === 'medium' ? 'caution' : 'safe'
      setRecentLookups((prev) => [
        {
          id: String(Date.now()),
          query: res.domain || recruiterEmail.trim(),
          type: 'domain' as const,
          timestamp: 'Just now',
          status
        },
        ...prev.filter(p => p.query !== (res.domain || recruiterEmail.trim()))
      ].slice(0, 6))
    } catch (err) {
      setDomainError(err instanceof Error ? err.message : 'Domain analysis failed.')
    } finally {
      setAnalyzingDomain(false)
    }
  }

  const handleQuickLookup = (item: RecentLookup) => {
    if (item.type === 'domain') {
      setRecruiterEmail(item.query)
      analyzeDomain(token, item.query).then(setDomainResult).catch(() => {})
    } else {
      setCompanyWebsite(item.query)
      verifyCompany(token, '', item.query).then(setCompanyResult).catch(() => {})
    }
  }

  return (
    <PageContainer maxWidth="1200px">
      <PageHeader
        title="Domain & Identity Intel"
        subtitlePrefix="Investigate recruiter domains and corporate entities for"
        rotatingPhrases={['recent domain registration', 'missing MX mail records', 'SSL discrepancies', 'lookalike brand spoofing']}
        subtitleSuffix="."
      />

      {/* ── Top Input Cards (Company Check & Recruiter Mail Check) ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', marginBottom: '28px' }}>
        {/* Company Verification Card */}
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <IconGlobe size={16} color="var(--accent)" />
            <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Company Domain Check
            </h3>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 16px', lineHeight: 1.5 }}>
            Verify whether the corporate employer domain exists, has active nameservers, and maintains valid SSL.
          </p>

          <form onSubmit={handleVerifyCompany}>
            <div className="field-group" style={{ marginBottom: '12px' }}>
              <label>Company name</label>
              <input
                type="text"
                placeholder={companyCycling.placeholder}
                onFocus={companyCycling.onFocus}
                onBlur={companyCycling.onBlur}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>

            <div className="field-group" style={{ marginBottom: '16px' }}>
              <label>Company domain / website</label>
              <input
                type="text"
                placeholder="e.g. cloudscale.io, acme.com"
                value={companyWebsite}
                onChange={(e) => setCompanyWebsite(e.target.value)}
              />
            </div>

            {companyError && <div className="notice error" style={{ marginBottom: '12px' }}>{companyError}</div>}

            <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={verifyingCompany}>
              {verifyingCompany ? 'Checking domain resolution...' : 'Verify company domain'}
            </button>
          </form>
        </div>

        {/* Recruiter Email & Domain Intel Card */}
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <IconMail size={16} color="var(--accent)" />
            <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Recruiter Email &amp; MX Records
            </h3>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 16px', lineHeight: 1.5 }}>
            Detect free webmail providers (@gmail, @yahoo), check MX server routing, and catch spoofed lookalikes.
          </p>

          <form onSubmit={handleAnalyzeDomain}>
            <div className="field-group" style={{ marginBottom: '28px' }}>
              <label>Recruiter email address or domain</label>
              <input
                type="text"
                placeholder={domainCycling.placeholder}
                onFocus={domainCycling.onFocus}
                onBlur={domainCycling.onBlur}
                value={recruiterEmail}
                onChange={(e) => setRecruiterEmail(e.target.value)}
              />
            </div>

            {domainError && <div className="notice error" style={{ marginBottom: '12px' }}>{domainError}</div>}

            <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={analyzingDomain}>
              {analyzingDomain ? 'Querying MX servers & DNS...' : 'Inspect recruiter email'}
            </button>
          </form>
        </div>
      </div>

      {/* ── Results Area (Empty state or Active Intelligence Card) ── */}
      <div className="card" style={{ padding: '20px', marginBottom: '28px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 16px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          Investigation Results
        </h3>

        {!companyResult && !domainResult && (
          <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
            <TypewriterText text="No active domain investigation. Enter a company name or recruiter email above to run forensic checks." speed={20} />
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
          {companyResult && (
            <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius)', padding: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
                  {companyResult.website || companyResult.companyName}
                </span>
                <span className={`status-dot ${companyResult.riskLevel === 'high' ? 'risky' : companyResult.riskLevel === 'medium' ? 'caution' : 'safe'}`} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12px', marginBottom: '12px' }}>
                <div><span style={{ color: 'var(--text-muted)' }}>DNS: </span><strong style={{ color: 'var(--text-main)' }}>{companyResult.domainExists ? 'Active' : 'Unresolved'}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>SSL: </span><strong style={{ color: 'var(--text-main)' }}>{companyResult.sslValid ? 'Valid HTTPS' : 'Missing'}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Host: </span><strong style={{ color: 'var(--text-main)' }}>{companyResult.reachable ? 'Reachable' : 'Down'}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Age: </span><strong style={{ color: 'var(--text-main)' }}>{companyResult.domainAgeLabel || 'Unknown'}</strong></div>
              </div>

              {companyResult.suspiciousPatterns.length > 0 && (
                <div style={{ fontSize: '12px', color: 'var(--danger)', marginBottom: '8px' }}>
                  Risk markers: {companyResult.suspiciousPatterns.join(', ')}
                </div>
              )}
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
                {companyResult.summary}
              </p>
            </div>
          )}

          {domainResult && (
            <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius)', padding: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
                  @{domainResult.domain}
                </span>
                <span className={`status-dot ${domainResult.riskLevel === 'high' ? 'risky' : domainResult.riskLevel === 'medium' ? 'caution' : 'safe'}`} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12px', marginBottom: '12px' }}>
                <div><span style={{ color: 'var(--text-muted)' }}>Provider: </span><strong style={{ color: 'var(--text-main)' }}>{domainResult.providerName}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>MX Records: </span><strong style={{ color: 'var(--text-main)' }}>{domainResult.hasMxRecords ? 'Configured' : 'Missing'}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Spoofing: </span><strong style={{ color: 'var(--text-main)' }}>{domainResult.isLookalike ? 'Lookalike detected' : 'Clean'}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Domain: </span><strong style={{ color: 'var(--text-main)' }}>{domainResult.domainExists ? 'Registered' : 'Not found'}</strong></div>
              </div>

              {domainResult.flags.length > 0 && (
                <div style={{ fontSize: '12px', color: 'var(--danger)', marginBottom: '8px' }}>
                  Risk markers: {domainResult.flags.join(', ')}
                </div>
              )}
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
                {domainResult.summary}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── "What We Check" Row & "Recent Lookups" ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
        {/* What We Check Card */}
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
            <IconShield size={16} color="var(--accent)" />
            <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              What We Check
            </h3>
          </div>

          <StaggerContainer as="div" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {WHAT_WE_CHECK.map((item, idx) => (
              <StaggerItem key={idx}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-main)' }}>
                    {item.title}
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                    {item.desc}
                  </span>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>

        {/* Recent Lookups Card */}
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <IconHistory size={16} color="var(--text-muted)" />
              <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Recent Lookups
              </h3>
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>
              {recentLookups.length} SAVED
            </span>
          </div>

          {recentLookups.length === 0 ? (
            <div style={{ padding: '16px 0', fontSize: '12px', color: 'var(--text-muted)' }}>
              No recent domain queries saved.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {recentLookups.map((item) => {
                const dotColor = item.status === 'high' ? 'var(--danger)' : item.status === 'caution' ? 'var(--warn)' : 'var(--safe)'
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleQuickLookup(item)}
                    style={{
                      width: '100%',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius)',
                      padding: '8px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      textAlign: 'left',
                      height: 'auto',
                      transition: 'background-color var(--transition)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: dotColor, flexShrink: 0 }} />
                      <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.query}
                      </span>
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--text-subtle)', textTransform: 'uppercase', flexShrink: 0 }}>
                      {item.type}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  )
}
