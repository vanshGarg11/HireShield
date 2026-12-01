import { useMemo, useState } from 'react'
import type { ScanRecord } from '../types'
import { PageContainer } from './ui/PageContainer'
import { PageHeader } from './ui/PageHeader'
import { CountUp, TypewriterText, ScrambleText } from './ui/MotionPrimitives'
import { useCyclingPlaceholder } from '../lib/useCyclingPlaceholder'
import { IconDownload } from './Icons'

type HistoryPanelProps = {
  history: ScanRecord[]
  loading: boolean
  token: string
  onSelectScan: (scan: ScanRecord) => void
  onDeleteScan: (scanId: number | string) => void
  onUpdateScanStatus?: (
    scanId: number | string,
    status: 'none' | 'safe_to_apply' | 'applied' | 'reported_scam' | 'avoided'
  ) => void
}

const formatDate = (value?: string) => {
  if (!value) return 'Just now'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recently'

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

const ROWS_PER_PAGE = 20

export const HistoryPanel = ({
  history,
  loading,
  token,
  onSelectScan,
  onDeleteScan,
  onUpdateScanStatus
}: HistoryPanelProps) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [filterVerdict, setFilterVerdict] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [currentPage, setCurrentPage] = useState(1)

  const searchCycling = useCyclingPlaceholder([
    'Search role, company, or keyword...',
    'e.g. Software Engineer, Wire Transfer...',
    'Filter by verdict on the right...'
  ])

  // Top Statistics calculation
  const stats = useMemo(() => {
    let safe = 0
    let caution = 0
    let risky = 0
    history.forEach((h) => {
      if (h.verdict === 'safe') safe++
      else if (h.verdict === 'caution') caution++
      else if (h.verdict === 'risky') risky++
    })
    return { total: history.length, safe, caution, risky }
  }, [history])

  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      const text = String(item.input_text || '').toLowerCase()
      const title = String((item as any).job_title || '').toLowerCase()
      const company = String((item as any).company_name || '').toLowerCase()
      const q = searchQuery.toLowerCase().trim()

      const matchesSearch = !q || text.includes(q) || title.includes(q) || company.includes(q)
      const matchesVerdict = filterVerdict === 'all' || item.verdict === filterVerdict
      const itemStatus = item.application_status || 'none'
      const matchesStatus = filterStatus === 'all' || itemStatus === filterStatus
      return matchesSearch && matchesVerdict && matchesStatus
    })
  }, [history, searchQuery, filterVerdict, filterStatus])

  // Pagination logic
  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / ROWS_PER_PAGE))
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * ROWS_PER_PAGE
    return filteredHistory.slice(start, start + ROWS_PER_PAGE)
  }, [filteredHistory, currentPage])

  const handleDownloadCsv = () => {
    if (history.length === 0) return
    const API_BASE = import.meta.env.VITE_API_URL || ''
    window.open(`${API_BASE}/api/scan/export?format=csv&token=${token}`, '_blank')
  }

  const getVerdictLabel = (verdict: string) => {
    if (verdict === 'safe') return 'Low Risk'
    if (verdict === 'caution') return 'Caution'
    return 'High Risk'
  }

  return (
    <PageContainer maxWidth="1280px">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <PageHeader
          title="Scan Audit History"
          subtitlePrefix="Search, filter, and inspect previously analyzed job postings with"
          rotatingPhrases={['verdict metrics', 'timestamp tracking', 'risk breakdown logs', 'audit export options']}
          subtitleSuffix="."
          style={{ marginBottom: '20px' }}
        />

        {history.length > 0 && (
          <button
            type="button"
            className="btn-secondary"
            onClick={handleDownloadCsv}
            style={{ marginTop: '24px' }}
          >
            <IconDownload size={14} />
            <span>Export CSV</span>
          </button>
        )}
      </div>

      {/* ── Top Stats Row (Count-up Numbers) ── */}
      <div className="kpi-row" style={{ marginBottom: '24px' }}>
        <div className="kpi-cell">
          <small>Total Scans</small>
          <strong className="tabular-nums">
            <CountUp to={stats.total} duration={0.6} />
          </strong>
        </div>
        <div className="kpi-cell">
          <small>Low Risk (Safe)</small>
          <strong className="tabular-nums" style={{ color: 'var(--safe)' }}>
            <CountUp to={stats.safe} duration={0.6} />
          </strong>
        </div>
        <div className="kpi-cell">
          <small>Caution Advised</small>
          <strong className="tabular-nums" style={{ color: 'var(--warn)' }}>
            <CountUp to={stats.caution} duration={0.6} />
          </strong>
        </div>
        <div className="kpi-cell">
          <small>High Scam Risk</small>
          <strong className="tabular-nums" style={{ color: 'var(--danger)' }}>
            <CountUp to={stats.risky} duration={0.6} />
          </strong>
        </div>
      </div>

      {/* ── Search and Filter Bar ── */}
      {history.length > 0 && (
        <div className="history-controls" style={{ marginBottom: '20px' }}>
          <input
            className="history-search-input"
            type="text"
            placeholder={searchCycling.placeholder}
            onFocus={searchCycling.onFocus}
            onBlur={searchCycling.onBlur}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setCurrentPage(1)
            }}
          />

          <div className="filter-tabs">
            {['all', 'safe', 'caution', 'risky'].map((v) => (
              <button
                key={v}
                type="button"
                className={`filter-tab ${filterVerdict === v ? 'active' : ''}`}
                onClick={() => {
                  setFilterVerdict(v)
                  setCurrentPage(1)
                }}
              >
                {v === 'all' ? 'All' : v === 'safe' ? 'Safe' : v === 'caution' ? 'Caution' : 'Risky'}
              </button>
            ))}
          </div>

          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value)
              setCurrentPage(1)
            }}
            aria-label="Filter by application status"
            style={{
              height: '36px',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              color: 'var(--text-main)',
              padding: '0 10px',
              fontSize: '12px'
            }}
          >
            <option value="all">All Statuses</option>
            <option value="none">Untagged</option>
            <option value="safe_to_apply">Safe to Apply</option>
            <option value="applied">Applied</option>
            <option value="reported_scam">Reported Scam</option>
            <option value="avoided">Avoided</option>
          </select>
        </div>
      )}

      {/* ── Table Content ── */}
      {loading ? (
        <div className="card" style={{ textAlign: 'center', padding: '36px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Loading scan history records...</p>
        </div>
      ) : history.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <h3 style={{ fontSize: '15px', color: 'var(--text-main)', marginBottom: '8px' }}>No scans recorded</h3>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            <TypewriterText text="Job postings analyzed in the Scanner tab will appear here automatically." speed={20} />
          </p>
        </div>
      ) : filteredHistory.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '36px' }}>
          <p style={{ color: 'var(--text-muted)' }}>No scans match "{searchQuery}".</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-container" style={{ margin: 0, border: 'none' }}>
            <table className="minimal-table">
              <thead>
                <tr>
                  <th style={{ width: '130px' }}>Verdict</th>
                  <th style={{ minWidth: '280px' }}>Role &amp; Details</th>
                  <th style={{ width: '140px' }}>Status</th>
                  <th style={{ width: '80px' }}>Type</th>
                  <th style={{ width: '95px' }}>Confidence</th>
                  <th style={{ width: '130px' }}>Date</th>
                  <th style={{ width: '120px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRows.map((scan, idx) => {
                  const scanId = scan.scanId ?? scan.id ?? idx
                  const text = scan.input_text || ''
                  const titleMatch = text.match(/(?:^|\n)\s*(?:Job\s*Title|Title|Position|Role)\s*:\s*([^\n\r]+)/i)
                  const compMatch = text.match(/(?:^|\n)\s*(?:Company\s*Name|Company|Employer|Organization)\s*:\s*([^\n\r]+)/i)
                  const title = (scan as any).job_title || (titleMatch ? titleMatch[1].trim() : '')
                  const company = (scan as any).company_name || (compMatch ? compMatch[1].trim() : '')
                  const cleanedFirstLine = text
                    .replace(/^(?:Job\s*Title|Title|Position|Role)\s*:\s*/i, '')
                    .split(/\r?\n/)[0]
                    .replace(/\s*(?:Company\s*Name|Company|Employer)\s*:.*$/i, '')
                    .trim()
                  const displayTitle = title || (cleanedFirstLine.slice(0, 65) + (cleanedFirstLine.length > 65 ? '...' : ''))
                  const verdictClass = scan.verdict === 'safe' ? 'safe' : scan.verdict === 'caution' ? 'caution' : 'risky'
                  const verdictColor = scan.verdict === 'safe' ? 'var(--safe)' : scan.verdict === 'caution' ? 'var(--warn)' : 'var(--danger)'

                  return (
                    <tr key={`${scanId}-${idx}`} onClick={() => onSelectScan(scan)} style={{ cursor: 'pointer' }}>
                      <td>
                        <div className="table-verdict">
                          <span className={`status-dot ${verdictClass}`} />
                          <span style={{ color: verdictColor, fontWeight: 500 }}>
                            <ScrambleText text={getVerdictLabel(scan.verdict)} />
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="table-cell-title" style={{ fontWeight: 500, fontSize: '13px', color: 'var(--text-main)' }}>
                          {displayTitle}
                        </div>
                        {company && (
                          <div style={{ fontSize: '12px', color: 'var(--text-subtle)', marginTop: '2px' }}>
                            {company}
                          </div>
                        )}
                      </td>

                      <td onClick={(e) => e.stopPropagation()}>
                        <select
                          value={scan.application_status || 'none'}
                          onChange={(e) => {
                            const nextStatus = e.target.value as 'none' | 'safe_to_apply' | 'applied' | 'reported_scam' | 'avoided'
                            if (scan.scanId || scan.id) {
                              onUpdateScanStatus?.(scan.scanId ?? scan.id!, nextStatus)
                            }
                          }}
                          aria-label="Job application status"
                          style={{
                            height: '28px',
                            fontSize: '11.5px',
                            padding: '0 8px',
                            borderRadius: '6px',
                            background: 'var(--bg-subtle)',
                            border: '1px solid var(--border)',
                            color:
                              scan.application_status === 'applied' || scan.application_status === 'safe_to_apply'
                                ? '#34d399'
                                : scan.application_status === 'reported_scam' || scan.application_status === 'avoided'
                                ? '#f87171'
                                : 'var(--text-muted)'
                          }}
                        >
                          <option value="none">Untagged</option>
                          <option value="safe_to_apply">Safe to Apply</option>
                          <option value="applied">Applied</option>
                          <option value="reported_scam">Reported Scam</option>
                          <option value="avoided">Avoided</option>
                        </select>
                      </td>

                      <td>
                        <span style={{ fontSize: '11px', color: 'var(--text-subtle)', letterSpacing: '0.04em' }}>
                          {scan.input_type ? scan.input_type.toUpperCase() : 'TEXT'}
                        </span>
                      </td>

                      <td>
                        <span className="table-num tabular-nums" style={{ fontWeight: 500 }}>
                          <CountUp to={Math.round(Number(scan.confidence) || 0)} duration={0.6} />%
                        </span>
                      </td>

                      <td>
                        <time style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                          {formatDate(scan.savedAt || scan.created_at)}
                        </time>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '8px' }}>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ height: '28px', fontSize: '12px', padding: '0 8px' }}
                            onClick={(e) => {
                              e.stopPropagation()
                              onSelectScan(scan)
                            }}
                          >
                            Inspect
                          </button>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ height: '28px', fontSize: '12px', padding: '0 8px', color: 'var(--text-subtle)' }}
                            onClick={(e) => {
                              e.stopPropagation()
                              if (scan.scanId || scan.id) {
                                onDeleteScan(scan.scanId ?? scan.id!)
                              }
                            }}
                            title="Delete scan"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* ── Pagination Footer (20 rows per page) ── */}
          <div
            style={{
              padding: '12px 20px',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--bg-subtle)'
            }}
          >
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
              Showing {Math.min((currentPage - 1) * ROWS_PER_PAGE + 1, filteredHistory.length)}–{Math.min(currentPage * ROWS_PER_PAGE, filteredHistory.length)} of {filteredHistory.length} scans
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span style={{ fontSize: '12px', color: 'var(--text-subtle)', fontVariantNumeric: 'tabular-nums', padding: '0 4px' }}>
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                className="btn-secondary"
                style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  )
}
