import React, { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { HighlightToken } from '../types'

if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
}

interface PdfHighlightBox {
  id: string
  left: number
  top: number
  width: number
  height: number
  text: string
  token: HighlightToken
  lineText: string
}

interface PdfLineBox {
  id: string
  pageNumber: number
  left: number
  top: number
  width: number
  height: number
  fontSize: number
  text: string
}

interface RenderedPage {
  pageNumber: number
  width: number
  height: number
  dataUrl: string
  highlights: PdfHighlightBox[]
  lines: PdfLineBox[]
}

interface InteractivePdfViewerProps {
  fileUrl: string
  fileName?: string | null
  highlightRegex: RegExp | null
  tokenMap: Map<string, HighlightToken>
  resumeText: string
  fieldReplacements?: Array<{ from: string; to: string }>
  onReplaceText: (oldText: string, newText: string) => string
  onRecalculate?: (updatedText?: string) => void
}

const HIGHLIGHT_STYLES: Record<string, { bg: string; border: string }> = {
  matched: { bg: 'rgba(16, 185, 129, 0.24)', border: '1.5px solid rgba(16, 185, 129, 0.75)' },
  metric: { bg: 'rgba(56, 189, 248, 0.24)', border: '1.5px solid rgba(56, 189, 248, 0.75)' },
  weak_verb: { bg: 'rgba(245, 158, 11, 0.28)', border: '1.5px solid rgba(245, 158, 11, 0.85)' },
  cliche: { bg: 'rgba(239, 68, 68, 0.24)', border: '1.5px solid rgba(239, 68, 68, 0.8)' },
  power_verb: { bg: 'rgba(168, 85, 247, 0.22)', border: '1.5px solid rgba(168, 85, 247, 0.75)' }
}

export const InteractivePdfViewer: React.FC<InteractivePdfViewerProps> = ({
  fileUrl,
  fileName,
  highlightRegex,
  tokenMap,
  resumeText,
  fieldReplacements = [],
  onReplaceText,
  onRecalculate
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState<RenderedPage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editMode, setEditMode] = useState(true)
  const [activeHighlight, setActiveHighlight] = useState<{
    box: PdfHighlightBox
    pageNumber: number
  } | null>(null)
  const [editingLine, setEditingLine] = useState<{
    line: PdfLineBox
    draft: string
  } | null>(null)
  const [lineOverrides, setLineOverrides] = useState<Record<string, string>>({})

  useEffect(() => {
    let cancelled = false

    const renderPdf = async () => {
      setLoading(true)
      setError('')
      try {
        const containerWidth = containerRef.current?.clientWidth || 760
        const targetWidth = Math.max(520, Math.min(containerWidth - 16, 860))

        const loadingTask = pdfjsLib.getDocument({ url: fileUrl, useSystemFonts: true })
        const pdf = await loadingTask.promise
        const rendered: RenderedPage[] = []

        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p)
          const baseViewport = page.getViewport({ scale: 1 })
          const scale = targetWidth / baseViewport.width
          const viewport = page.getViewport({ scale })

          const canvas = document.createElement('canvas')
          const dpr = window.devicePixelRatio || 1
          canvas.width = Math.floor(viewport.width * dpr)
          canvas.height = Math.floor(viewport.height * dpr)
          const ctx = canvas.getContext('2d')
          if (!ctx) continue

          ctx.scale(dpr, dpr)
          await page.render({ canvasContext: ctx, viewport, canvas }).promise
          const dataUrl = canvas.toDataURL('image/png')

          const textContent = await page.getTextContent()
          const highlights: PdfHighlightBox[] = []
          const rawItems: Array<{
            str: string
            left: number
            top: number
            width: number
            height: number
            fontSize: number
          }> = []

          for (const rawItem of textContent.items as any[]) {
            const str: string = rawItem?.str ?? ''
            if (!str.trim()) continue
            const tx = pdfjsLib.Util.transform(viewport.transform, rawItem.transform)
            const fontSize = Math.max(8, Math.hypot(tx[2], tx[3]) || (rawItem.height || 10) * scale)
            const left = tx[4]
            const top = tx[5] - fontSize * 0.88
            const width = Math.max(4, (rawItem.width || str.length * 5) * scale)
            const height = fontSize * 1.18

            rawItems.push({ str, left, top, width, height, fontSize })
          }

          // Group items into visual lines by Y position
          const lines: PdfLineBox[] = []
          let curGroup: typeof rawItems = []
          let lastTop: number | null = null

          const flushGroup = (idx: number) => {
            if (curGroup.length === 0) return
            const minLeft = Math.min(...curGroup.map(i => i.left))
            const minTop = Math.min(...curGroup.map(i => i.top))
            const maxRight = Math.max(...curGroup.map(i => i.left + i.width))
            const maxBottom = Math.max(...curGroup.map(i => i.top + i.height))
            const avgFont = curGroup.reduce((s, i) => s + i.fontSize, 0) / curGroup.length
            const lineText = curGroup.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim()
            if (lineText) {
              lines.push({
                id: `p${p}-l${idx}`,
                pageNumber: p,
                left: minLeft,
                top: minTop,
                width: Math.max(12, maxRight - minLeft),
                height: Math.max(12, maxBottom - minTop),
                fontSize: avgFont,
                text: lineText
              })
            }
            curGroup = []
          }

          rawItems.forEach((item, idx) => {
            if (lastTop !== null && Math.abs(item.top - lastTop) > Math.max(4, item.fontSize * 0.45)) {
              flushGroup(idx)
            }
            curGroup.push(item)
            lastTop = item.top
          })
          flushGroup(rawItems.length)

          // Build highlight boxes from line items or individual items
          if (highlightRegex) {
            const globalRx = new RegExp(highlightRegex.source, 'gi')
            rawItems.forEach((item, itemIdx) => {
              const parentLine =
                lines.find(l => Math.abs(l.top - item.top) <= 6 && item.left >= l.left - 4)
                  ?.text || item.str

              globalRx.lastIndex = 0
              let match: RegExpExecArray | null
              while ((match = globalRx.exec(item.str)) !== null) {
                const matchedText = match[0]
                const token = tokenMap.get(matchedText.toLowerCase())
                if (!token) continue
                const startRatio = match.index / Math.max(1, item.str.length)
                const lenRatio = matchedText.length / Math.max(1, item.str.length)
                highlights.push({
                  id: `p${p}-h${itemIdx}-${match.index}`,
                  left: item.left + item.width * startRatio,
                  top: item.top,
                  width: Math.max(10, item.width * lenRatio),
                  height: item.height,
                  text: matchedText,
                  token,
                  lineText: parentLine
                })
              }
            })
          }

          rendered.push({
            pageNumber: p,
            width: viewport.width,
            height: viewport.height,
            dataUrl,
            highlights,
            lines
          })
        }

        if (!cancelled) {
          setPages(rendered)
          setLoading(false)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to render PDF preview.')
          setLoading(false)
        }
      }
    }

    renderPdf()
    return () => {
      cancelled = true
    }
  }, [fileUrl, highlightRegex, tokenMap])

  const applyLineEdit = (line: PdfLineBox, newText: string) => {
    const trimmed = newText.trim()
    if (!trimmed) return
    const currentText = lineOverrides[line.id] ?? line.text
    setLineOverrides(prev => ({ ...prev, [line.id]: trimmed }))
    const targetToReplace = resumeText.includes(currentText) ? currentText : line.text
    const updated = onReplaceText(targetToReplace, trimmed)
    setEditingLine(null)
    onRecalculate?.(updated)
  }

  const applyTokenFix = (oldWord: string, newWord: string, box: PdfHighlightBox) => {
    const updated = onReplaceText(oldWord, newWord)
    // Also update the visual line override on the PDF if we find the matching line
    for (const page of pages) {
      const targetLine = page.lines.find(l => l.text === box.lineText)
      if (targetLine) {
        const cur = lineOverrides[targetLine.id] ?? targetLine.text
        const rx = new RegExp(`\\b${oldWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
        setLineOverrides(prev => ({ ...prev, [targetLine.id]: cur.replace(rx, newWord) }))
        break
      }
    }
    setActiveHighlight(null)
    onRecalculate?.(updated)
  }

  return (
    <div ref={containerRef} style={{ width: '100%' }} onClick={() => setActiveHighlight(null)}>
      {/* Top Toolbar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
          marginBottom: '10px',
          padding: '8px 12px',
          borderRadius: '8px',
          background: 'var(--bg-subtle)',
          border: '1px solid var(--border-subtle)',
          fontSize: '12px',
          color: 'var(--text-muted)'
        }}
      >
        <span>
          Original PDF: <strong style={{ color: 'var(--text-main)' }}>{fileName || 'Resume.pdf'}</strong>
          <span style={{ marginLeft: '8px', color: 'var(--text-subtle)' }}>
            • Click any highlighted keyword for 1-click fixes, or enable Direct Edit
          </span>
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            className={editMode ? 'btn-primary' : 'btn-secondary'}
            style={{ height: '28px', fontSize: '11.5px', padding: '0 10px' }}
            onClick={(e) => {
              e.stopPropagation()
              setEditMode(v => !v)
              setEditingLine(null)
            }}
          >
            {editMode ? '✓ Direct Edit: ON (Click any line)' : '✏️ Direct Edit PDF'}
          </button>
          <a
            href={fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: '#38bdf8', textDecoration: 'none', fontWeight: 600, fontSize: '11.5px' }}
          >
            Open Tab ↗
          </a>
        </div>
      </div>

      {loading && (
        <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
          Rendering original PDF with interactive keyword highlights...
        </div>
      )}

      {error && (
        <div style={{ padding: '16px', borderRadius: '8px', background: 'rgba(239,68,68,0.1)', color: 'var(--danger)', fontSize: '13px' }}>
          {error}
        </div>
      )}

      {/* Rendered PDF Pages */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center' }}>
        {pages.map(page => (
          <div
            key={page.pageNumber}
            style={{
              position: 'relative',
              width: `${page.width}px`,
              height: `${page.height}px`,
              background: '#ffffff',
              borderRadius: '8px',
              boxShadow: '0 8px 28px rgba(0,0,0,0.35)',
              overflow: 'visible'
            }}
          >
            <img
              src={page.dataUrl}
              alt={`Resume page ${page.pageNumber}`}
              style={{
                width: `${page.width}px`,
                height: `${page.height}px`,
                display: 'block',
                borderRadius: '8px',
                userSelect: 'none'
              }}
            />

            {/* Direct-edited line & form-synced visual overrides */}
            {(() => {
              // Detect multi-line paragraph replacements (e.g. Professional Summary)
              const multiLineBlocks: Array<{
                key: string
                left: number
                top: number
                width: number
                height: number
                fontSize: number
                text: string
              }> = []
              const consumedLineIds = new Set<string>()

              for (let rIdx = 0; rIdx < fieldReplacements.length; rIdx++) {
                const { from, to } = fieldReplacements[rIdx]
                const cleanFrom = from.trim()
                const cleanTo = to.trim()
                if (!cleanFrom || cleanFrom === cleanTo || cleanFrom.length < 45) continue

                const normFrom = cleanFrom.replace(/\s+/g, ' ').toLowerCase()
                // Find contiguous slice of lines whose joined text matches normFrom
                for (let start = 0; start < page.lines.length; start++) {
                  let joined = ''
                  for (let end = start; end < Math.min(page.lines.length, start + 8); end++) {
                    joined = (joined ? `${joined} ` : '') + page.lines[end].text.replace(/\s+/g, ' ').toLowerCase()
                    if (joined.includes(normFrom) || (end > start && normFrom.startsWith(page.lines[start].text.toLowerCase().slice(0, 20)) && joined.length >= normFrom.length * 0.85)) {
                      const slice = page.lines.slice(start, end + 1)
                      slice.forEach(l => consumedLineIds.add(l.id))
                      multiLineBlocks.push({
                        key: `ml-${rIdx}-${start}`,
                        left: Math.min(...slice.map(l => l.left)),
                        top: Math.min(...slice.map(l => l.top)),
                        width: Math.max(...slice.map(l => l.left + l.width)) - Math.min(...slice.map(l => l.left)),
                        height: Math.max(...slice.map(l => l.top + l.height)) - Math.min(...slice.map(l => l.top)),
                        fontSize: slice[0].fontSize,
                        text: cleanTo
                      })
                      break
                    }
                  }
                }
              }

              return (
                <>
                  {multiLineBlocks.map(blk => (
                    <div
                      key={blk.key}
                      style={{
                        position: 'absolute',
                        left: `${blk.left - 2}px`,
                        top: `${blk.top - 1}px`,
                        width: `${blk.width + 6}px`,
                        minHeight: `${blk.height + 4}px`,
                        background: '#ffffff',
                        color: '#111827',
                        fontSize: `${Math.max(9, blk.fontSize * 0.92)}px`,
                        lineHeight: 1.38,
                        fontFamily: 'Arial, Helvetica, sans-serif',
                        padding: '2px 3px',
                        borderRadius: '2px',
                        boxShadow: '0 0 0 1px rgba(56, 189, 248, 0.45)',
                        zIndex: 4
                      }}
                    >
                      {blk.text}
                    </div>
                  ))}

                  {page.lines.map(line => {
                    if (consumedLineIds.has(line.id)) return null

                    let syncedText = lineOverrides[line.id] ?? line.text
                    for (const { from, to } of fieldReplacements) {
                      const cleanFrom = from.trim()
                      const cleanTo = to.trim()
                      if (!cleanFrom || cleanFrom === cleanTo || cleanFrom.length >= 45) continue
                      if (syncedText.includes(cleanFrom)) {
                        syncedText = syncedText.replace(cleanFrom, cleanTo)
                      } else if (cleanFrom.length >= 3) {
                        const esc = cleanFrom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
                        const rx = new RegExp(esc, 'i')
                        if (rx.test(syncedText)) {
                          syncedText = syncedText.replace(rx, cleanTo)
                        }
                      }
                    }

                    const hasVisualChange = syncedText !== line.text
                    const isEditingThis = editingLine?.line.id === line.id

                    return (
                      <React.Fragment key={line.id}>
                        {hasVisualChange && !isEditingThis && (
                          <div
                            onClick={(e) => {
                              if (!editMode) return
                              e.stopPropagation()
                              setEditingLine({ line, draft: syncedText })
                            }}
                            title={editMode ? 'Click to edit this line' : undefined}
                            style={{
                              position: 'absolute',
                              left: `${line.left - 2}px`,
                              top: `${line.top - 1}px`,
                              minWidth: `${line.width + 4}px`,
                              minHeight: `${line.height + 2}px`,
                              background: '#ffffff',
                              color: '#111827',
                              fontSize: `${Math.max(9, line.fontSize * 0.92)}px`,
                              lineHeight: 1.25,
                              fontFamily: 'Arial, Helvetica, sans-serif',
                              padding: '1px 3px',
                              borderRadius: '2px',
                              boxShadow: '0 0 0 1px rgba(56, 189, 248, 0.45)',
                              cursor: editMode ? 'text' : 'default',
                              zIndex: 4
                            }}
                          >
                            {syncedText}
                          </div>
                        )}

                        {/* Clickable line hitbox in Direct Edit Mode */}
                        {editMode && !isEditingThis && (
                          <div
                            onClick={(e) => {
                              e.stopPropagation()
                              setEditingLine({ line, draft: syncedText })
                            }}
                            title="Click to edit this line directly"
                            style={{
                              position: 'absolute',
                              left: `${line.left - 3}px`,
                              top: `${line.top - 1}px`,
                              width: `${line.width + 6}px`,
                              height: `${line.height + 2}px`,
                              border: '1px dashed rgba(56, 189, 248, 0.55)',
                              borderRadius: '3px',
                              background: 'rgba(56, 189, 248, 0.05)',
                              cursor: 'text',
                              zIndex: 5
                            }}
                          />
                        )}

                        {/* Inline Editor Popup */}
                        {isEditingThis && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              position: 'absolute',
                              left: `${Math.max(8, line.left - 4)}px`,
                              top: `${line.top - 4}px`,
                              width: `${Math.max(320, Math.min(page.width - 16, line.width + 60))}px`,
                              background: '#0f172a',
                              border: '1.5px solid #38bdf8',
                              borderRadius: '8px',
                              padding: '8px',
                              boxShadow: '0 12px 28px rgba(0,0,0,0.45)',
                              zIndex: 30
                            }}
                          >
                            <textarea
                              rows={2}
                              autoFocus
                              value={editingLine.draft}
                              onChange={(e) => setEditingLine({ line, draft: e.target.value })}
                              style={{
                                width: '100%',
                                fontSize: '12px',
                                background: '#1e293b',
                                color: '#f8fafc',
                                border: '1px solid #334155',
                                borderRadius: '6px',
                                padding: '6px 8px',
                                resize: 'vertical'
                              }}
                            />
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '6px' }}>
                              <button
                                type="button"
                                className="btn-ghost"
                                style={{ height: '26px', fontSize: '11px', padding: '0 8px' }}
                                onClick={() => setEditingLine(null)}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                className="btn-primary"
                                style={{ height: '26px', fontSize: '11px', padding: '0 10px' }}
                                onClick={() => applyLineEdit(line, editingLine.draft)}
                              >
                                Save &amp; Update Score
                              </button>
                            </div>
                          </div>
                        )}
                      </React.Fragment>
                    )
                  })}
                </>
              )
            })()}

            {/* Keyword Highlight Overlays */}
            {page.highlights.map(box => {
              const st = HIGHLIGHT_STYLES[box.token.type] || HIGHLIGHT_STYLES.matched
              const isOpen = activeHighlight?.box.id === box.id
              return (
                <div
                  key={box.id}
                  onClick={(e) => {
                    e.stopPropagation()
                    setEditingLine(null)
                    setActiveHighlight(isOpen ? null : { box, pageNumber: page.pageNumber })
                  }}
                  title={box.token.note}
                  style={{
                    position: 'absolute',
                    left: `${box.left - 1}px`,
                    top: `${box.top}px`,
                    width: `${box.width + 2}px`,
                    height: `${box.height}px`,
                    background: st.bg,
                    borderBottom: st.border,
                    borderRadius: '3px',
                    cursor: 'pointer',
                    zIndex: isOpen ? 25 : 6
                  }}
                >
                  {isOpen && (
                    <div
                      className="enhancv-popover-card"
                      onClick={(e) => e.stopPropagation()}
                      style={{ top: `${box.height + 6}px`, left: 0 }}
                    >
                      <span className={`enhancv-popover-badge ${box.token.type}`}>
                        {box.token.type.replace('_', ' ')}
                      </span>
                      <p className="enhancv-popover-text">{box.token.note}</p>

                      {box.token.type === 'weak_verb' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '8px' }}>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                            1-CLICK POWER REPLACEMENTS:
                          </span>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {['Architected', 'Spearheaded', 'Engineered', 'Streamlined'].map(verb => (
                              <button
                                key={verb}
                                type="button"
                                className="enhancv-popover-fix-btn"
                                onClick={() => applyTokenFix(box.text, verb, box)}
                              >
                                → {verb}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {box.token.type === 'matched' && (
                        <div style={{ fontSize: '0.70rem', color: 'var(--safe)', marginBottom: '8px' }}>
                          ✓ Key skill required by employer job description.
                        </div>
                      )}

                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ height: '26px', fontSize: '11px', width: '100%' }}
                        onClick={() => {
                          const matchedLine = page.lines.find(l => l.text === box.lineText)
                          if (matchedLine) {
                            setActiveHighlight(null)
                            setEditingLine({
                              line: matchedLine,
                              draft: lineOverrides[matchedLine.id] ?? matchedLine.text
                            })
                          }
                        }}
                      >
                        ✏️ Edit This Line Directly
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
