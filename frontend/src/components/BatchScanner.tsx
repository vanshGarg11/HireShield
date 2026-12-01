import { useState } from 'react'
import type { ScanRecord } from '../types'
import { scanBatch } from '../lib/api'
import { PageContainer } from './ui/PageContainer'
import { PageHeader } from './ui/PageHeader'
import { CountUp, StaggerContainer, StaggerItem, TypewriterText, ScrambleText } from './ui/MotionPrimitives'
import { useCyclingPlaceholder } from '../lib/useCyclingPlaceholder'
import { IconUpload, IconDownload, IconFileText } from './Icons'

type BatchScannerProps = {
  token: string
  onInspectScan: (scan: ScanRecord) => void
}

const sampleCsvData = `title,company,description
"Senior Software Engineer","CloudScale Inc.","Design and deploy high-performance backend microservices using Node.js and TypeScript. Full compensation $155,000 + benefits."
"Remote Data Entry Assistant","Global Wealth LLC","URGENT HIRING! No experience needed! Earn $3500 weekly! Send refundable registration fee $250 via Western Union or wire transfer."
"Frontend React Developer","FinTech Innovations","Build beautiful responsive customer-facing financial dashboards with React, TypeScript, and modern CSS3."
"Online Customer Care Clerk","FastHire Group","Immediate job opening! Contact HR manager exclusively on Telegram @FastHireRecruiter. Must buy $99 starter software kit."
"DevOps Cloud Engineer","SecurePlatform Corp","Manage AWS Kubernetes clusters, configure Terraform pipelines, and monitor Grafana telemetry."`

export const BatchScanner = ({ token, onInspectScan }: BatchScannerProps) => {
  const [inputText, setInputText] = useState('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<any[]>([])
  const [summary, setSummary] = useState<{
    totalScanned: number
    riskyCount: number
    cautionCount: number
    safeCount: number
  } | null>(null)
  const [error, setError] = useState('')

  const cyclingInput = useCyclingPlaceholder([
    'Paste multiple job postings here, separated by double newline...\n\nExample 1: Software Engineer at Acme Corp...\n\nExample 2: Remote Data Entry $3,500/wk...',
    'Or upload a CSV with title, company, description columns...\n\nExample: "Junior Analyst","Tech Corp","Requirements: SQL, Python..."',
    'Supports plain text paragraphs, email invitations, or bulk scraped career portal rows.'
  ])

  const handleRunBatch = async (textToProcess?: string) => {
    const raw = (textToProcess !== undefined ? textToProcess : inputText).trim()
    if (!raw) return

    setLoading(true)
    setError('')

    try {
      const lines = raw.split('\n').filter(l => l.trim().length > 10)
      const items = lines.map((line, idx) => {
        const clean = line.replace(/^"|"$/g, '').trim()
        return {
          title: `Batch Post #${idx + 1}`,
          company: 'Analyzed Listing',
          text: clean,
          hasCompanyLogo: 1,
          hasQuestions: 1,
          telecommuting: 0,
          salaryRangePresent: 1
        }
      })

      const res = await scanBatch(token, items)
      setResults(res.results || [])
      setSummary({
        totalScanned: res.totalScanned,
        riskyCount: res.riskyCount,
        cautionCount: res.cautionCount,
        safeCount: res.safeCount
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch evaluation failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleLoadSampleBatch = () => {
    const lines = sampleCsvData.split('\n').slice(1).map(l => l.split('","')[2]?.replace(/"$/, '') || l).join('\n')
    setInputText(lines)
    handleRunBatch(lines)
  }

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([sampleCsvData], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'sample_batch_jobs.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleExportBatchResults = () => {
    if (results.length === 0) return
    const rows = [
      ['ID', 'Title', 'Verdict', 'Confidence', 'Risk Flags', 'Snippet'],
      ...results.map((r, i) => [
        `BATCH-${i + 1}`,
        `"${(r.title || 'Job').replace(/"/g, '""')}"`,
        r.verdict,
        `${r.confidence}%`,
        `"${(r.red_flags || []).join('; ').replace(/"/g, '""')}"`,
        `"${(r.text || '').slice(0, 100).replace(/"/g, '""')}"`
      ])
    ]
    const csvContent = rows.map(e => e.join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `batch_audit_results_${Date.now()}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (event) => {
      const content = event.target?.result as string
      if (content) {
        setInputText(content)
        handleRunBatch(content)
      }
    }
    reader.readAsText(file)
  }

  return (
    <PageContainer maxWidth="1200px">
      <PageHeader
        title="Batch Risk Scanner"
        subtitlePrefix="Process multiple job postings simultaneously to detect"
        rotatingPhrases={['systemic scam campaigns', 'cloned offer templates', 'bulk wire transfer traps', 'unverified domains']}
        subtitleSuffix="."
      />

      {/* ── 2-Column Layout (Content + 340px Side Panel, collapses under 1024px) ── */}
      <div className="batch-layout-split">
        {/* Left Column: Actions, Input, & Live Results Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0, width: '100%' }}>
          {/* Action Ribbon */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <label className="btn-secondary" style={{ height: '36px', padding: '0 14px', display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0, boxSizing: 'border-box' }}>
                <IconUpload size={14} />
                <span>Upload CSV</span>
                <input type="file" accept=".csv,.txt" onChange={handleFileUpload} style={{ display: 'none' }} />
              </label>

              <button type="button" className="btn-secondary" style={{ height: '36px', boxSizing: 'border-box' }} onClick={handleDownloadSampleCsv}>
                <IconDownload size={14} />
                <span>Sample CSV</span>
              </button>

              <button type="button" className="btn-secondary" style={{ height: '36px', boxSizing: 'border-box' }} onClick={handleLoadSampleBatch}>
                Load 5 samples
              </button>
            </div>

            {results.length > 0 && (
              <button type="button" className="btn-secondary" onClick={handleExportBatchResults}>
                Export CSV
              </button>
            )}
          </div>

          {/* Summary KPI Strip */}
          {summary && (
            <div className="kpi-row" style={{ margin: 0 }}>
              <div className="kpi-cell">
                <small>Total analyzed</small>
                <strong className="tabular-nums">
                  <CountUp to={summary.totalScanned} duration={0.6} />
                </strong>
              </div>
              <div className="kpi-cell">
                <small>Low risk</small>
                <strong className="tabular-nums" style={{ color: 'var(--safe)' }}>
                  <CountUp to={summary.safeCount} duration={0.6} />
                </strong>
              </div>
              <div className="kpi-cell">
                <small>Caution</small>
                <strong className="tabular-nums" style={{ color: 'var(--warn)' }}>
                  <CountUp to={summary.cautionCount} duration={0.6} />
                </strong>
              </div>
              <div className="kpi-cell">
                <small>High risk</small>
                <strong className="tabular-nums" style={{ color: 'var(--danger)' }}>
                  <CountUp to={summary.riskyCount} duration={0.6} />
                </strong>
              </div>
            </div>
          )}

          {/* Input Card */}
          <div className="card" style={{ padding: '20px' }}>
            <div className="field-group">
              <label htmlFor="batch-input">Batch input (one posting or CSV row per paragraph)</label>
              <textarea
                id="batch-input"
                rows={5}
                placeholder={cyclingInput.placeholder}
                onFocus={cyclingInput.onFocus}
                onBlur={cyclingInput.onBlur}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={loading}
              />
            </div>

            {error && <div className="notice error" style={{ marginBottom: '12px' }}>{error}</div>}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px' }}>
              <small>
                {inputText.trim() ? `${inputText.trim().split('\n').filter(l => l.trim().length > 10).length} listings ready to evaluate` : 'Supported: plaintext paragraphs or standard CSV'}
              </small>
              <button
                type="button"
                className="btn-primary"
                disabled={loading || !inputText.trim()}
                onClick={() => handleRunBatch()}
              >
                {loading ? 'Evaluating listings...' : 'Run batch audit'}
              </button>
            </div>
          </div>

          {/* Results Area with Empty State or Populated Table */}
          <div className="card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Audit Results {results.length > 0 && `(${results.length})`}
              </h3>
              {loading && <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Scanning items in parallel...</span>}
            </div>

            <div className="table-container" style={{ margin: 0 }}>
              <table className="minimal-table">
                <thead>
                  <tr>
                    <th style={{ width: '130px' }}>Verdict</th>
                    <th>Posting</th>
                    <th style={{ width: '110px' }}>Confidence</th>
                    <th style={{ width: '80px', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {results.length === 0 ? (
                    <tr>
                      <td colSpan={4} style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
                        <TypewriterText text="No batch audit executed yet. Paste postings or upload a CSV file to begin." speed={20} />
                      </td>
                    </tr>
                  ) : (
                    results.map((item, idx) => {
                      const verdictClass = item.verdict === 'safe' ? 'safe' : item.verdict === 'caution' ? 'caution' : 'risky'
                      const verdictLabel = item.verdict === 'safe' ? 'Low Risk' : item.verdict === 'caution' ? 'Caution' : 'High Risk'
                      const verdictColor = item.verdict === 'safe' ? 'var(--safe)' : item.verdict === 'caution' ? 'var(--warn)' : 'var(--danger)'

                      return (
                        <tr key={idx}>
                          <td>
                            <div className="table-verdict">
                              <span className={`status-dot ${verdictClass}`} />
                              <span style={{ color: verdictColor, fontWeight: 500 }}>
                                <ScrambleText text={verdictLabel} />
                              </span>
                            </div>
                          </td>

                          <td>
                            <div className="table-cell-title" style={{ fontWeight: 500 }}>
                              {item.title || `Posting #${idx + 1}`}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--text-subtle)', lineHeight: 1.4 }}>
                              {(item.text || '').slice(0, 90)}...
                            </div>
                          </td>

                          <td>
                            <span className="table-num tabular-nums" style={{ fontWeight: 500 }}>
                              <CountUp to={Math.round(item.confidence)} duration={0.6} />%
                            </span>
                          </td>

                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="btn-ghost"
                              style={{ height: '28px', fontSize: '12px' }}
                              onClick={() => onInspectScan({
                                scanId: `batch-${idx + 1}`,
                                verdict: item.verdict,
                                confidence: item.confidence,
                                red_flags: item.red_flags || [],
                                shap_explanation: item.shap_explanation || [],
                                input_text: item.text || '',
                                created_at: new Date().toISOString()
                              })}
                            >
                              Inspect
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: CSV Format & How It Works Side Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
          {/* CSV Format Specification Card */}
          <div className="card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
              <IconFileText size={15} color="var(--accent)" />
              <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                CSV Format
              </h3>
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5, margin: '0 0 12px' }}>
              Ensure your CSV file contains the following three header columns:
            </p>
            <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius)', padding: '8px 10px', fontSize: '11px', fontFamily: 'monospace', color: 'var(--text-main)', marginBottom: '14px' }}>
              title,company,description
            </div>

            <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-subtle)', textTransform: 'uppercase', marginBottom: '6px' }}>
              2-Row Example
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius)', padding: '8px', fontSize: '11px', lineHeight: 1.45 }}>
                <strong style={{ color: 'var(--text-main)' }}>Row 1 (Safe):</strong>
                <div style={{ color: 'var(--text-muted)', marginTop: '2px' }}>
                  "Software Engineer","CloudScale","Build reliable Node backend services..."
                </div>
              </div>
              <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius)', padding: '8px', fontSize: '11px', lineHeight: 1.45 }}>
                <strong style={{ color: 'var(--text-main)' }}>Row 2 (Fraud):</strong>
                <div style={{ color: 'var(--text-muted)', marginTop: '2px' }}>
                  "Data Typist","Global Wealth","Earn $3500 weekly. Send $250 Western Union fee..."
                </div>
              </div>
            </div>
          </div>

          {/* How Batch Scanning Works Card */}
          <div className="card" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 14px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              How Batch Scanning Works
            </h3>
            <StaggerContainer as="ol" style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <StaggerItem as="li">
                <div style={{ display: 'flex', gap: '10px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent)', fontVariantNumeric: 'tabular-nums', flexShrink: 0, marginTop: '2px' }}>
                    01
                  </span>
                  <div>
                    <strong style={{ fontSize: '13px', color: 'var(--text-main)', display: 'block', marginBottom: '2px' }}>
                      Upload or Paste
                    </strong>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                      Import a CSV file or paste job descriptions separated by blank lines into the batch editor.
                    </span>
                  </div>
                </div>
              </StaggerItem>

              <StaggerItem as="li">
                <div style={{ display: 'flex', gap: '10px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent)', fontVariantNumeric: 'tabular-nums', flexShrink: 0, marginTop: '2px' }}>
                    02
                  </span>
                  <div>
                    <strong style={{ fontSize: '13px', color: 'var(--text-main)', display: 'block', marginBottom: '2px' }}>
                      Parallel Evaluation
                    </strong>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                      Each listing is analyzed for fee payment traps, unverified domains, and salary anomalies simultaneously.
                    </span>
                  </div>
                </div>
              </StaggerItem>

              <StaggerItem as="li">
                <div style={{ display: 'flex', gap: '10px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent)', fontVariantNumeric: 'tabular-nums', flexShrink: 0, marginTop: '2px' }}>
                    03
                  </span>
                  <div>
                    <strong style={{ fontSize: '13px', color: 'var(--text-main)', display: 'block', marginBottom: '2px' }}>
                      Inspect &amp; Export
                    </strong>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                      Review verdicts, click Inspect to view forensic details, or export the full audited results as CSV.
                    </span>
                  </div>
                </div>
              </StaggerItem>
            </StaggerContainer>
          </div>
        </div>
      </div>
    </PageContainer>
  )
}
