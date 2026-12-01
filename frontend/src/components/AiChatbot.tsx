import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import type { ScanRecord } from '../types'
import { sendChatMessage } from '../lib/api'
import { IconX } from './Icons'

const renderFormattedMessage = (text: string) => {
  const lines = text.split('\n')
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g)
    return (
      <div key={lineIdx} style={{ minHeight: line.trim() ? undefined : '8px' }}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={pIdx} style={{ color: 'var(--text-main)', fontWeight: 600 }}>{part.slice(2, -2)}</strong>
          }
          return <span key={pIdx}>{part}</span>
        })}
      </div>
    )
  })
}

type AiChatbotProps = {
  token: string
  currentScan: ScanRecord | null
}

interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
  timestamp: string
}

export const AiChatbot = ({ token, currentScan }: AiChatbotProps) => {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open, loading])

  useEffect(() => {
    if (messages.length === 0) {
      setMessages([{
        role: 'assistant',
        text: 'Hello. I can help evaluate job postings, explain warning signs, or check whether an interview process is normal. What would you like to verify?',
        timestamp: new Date().toISOString()
      }])
    }
  }, [messages.length])

  const handleSendQuery = async (queryText?: string) => {
    const textToSend = (queryText !== undefined ? queryText : input).trim()
    if (!textToSend || loading) return

    setInput('')
    setLoading(true)

    setMessages(prev => [...prev, {
      role: 'user',
      text: textToSend,
      timestamp: new Date().toISOString()
    }])

    try {
      const data = await sendChatMessage(token, textToSend, currentScan ? {
        verdict: currentScan.verdict,
        confidence: currentScan.confidence,
        red_flags: currentScan.red_flags,
        input_text: currentScan.input_text
      } : null)

      setMessages(prev => [...prev, {
        role: 'assistant',
        text: data.reply || 'Analysis complete. No critical threats noted.',
        timestamp: new Date().toISOString()
      }])
    } catch {
      setMessages(prev => [...prev, {
        role: 'assistant',
        text: 'Unable to reach the assistant service. Please check your backend connection.',
        timestamp: new Date().toISOString()
      }])
    } finally {
      setLoading(false)
    }
  }

  const promptChips = [
    { label: 'Check current scan', query: 'Can you summarize the main risk factors in my currently scanned job?' },
    { label: 'Telegram interviews', query: 'Is it normal for a company to interview candidates exclusively on Telegram or WhatsApp?' },
    { label: 'Equipment checks', query: 'Is it normal for a recruiter to mail a check for home office equipment?' }
  ]

  return (
    <div className="ai-chatbot-root">
      {!open && (
        <button
          type="button"
          className="chatbot-launcher-minimal"
          onClick={() => setOpen(true)}
          title="Open Assistant"
        >
          <span className="status-dot safe" />
          <span>Assistant</span>
        </button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="chatbot-window-minimal"
            role="dialog"
            aria-label="Detection Assistant"
            style={{
              width: 'min(400px, calc(100vw - 32px))',
              height: 'min(520px, calc(100vh - 96px))'
            }}
          >
            {/* Header */}
            <div className="chatbot-header-minimal">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="status-dot safe" />
                <strong style={{ fontSize: '14px', color: 'var(--text-main)' }}>Detection Assistant</strong>
                <span style={{ fontSize: '10px', fontWeight: 700, padding: '1px 6px', borderRadius: '999px', background: 'rgba(56, 189, 248, 0.14)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
                  AI
                </span>
              </div>

              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ height: '24px', fontSize: '11px', padding: '0 6px' }}
                  onClick={() => setMessages([{
                    role: 'assistant',
                    text: 'Chat history cleared. How can I assist you with your job search today?',
                    timestamp: new Date().toISOString()
                  }])}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ height: '24px', width: '24px', padding: 0 }}
                  onClick={() => setOpen(false)}
                  title="Close"
                >
                  <IconX size={14} />
                </button>
              </div>
            </div>

            {/* Quick Prompt Chips (Single clean row) */}
            <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', gap: '6px', overflowX: 'auto', scrollbarWidth: 'none' }}>
              {promptChips.map((chip, i) => (
                <button
                  key={i}
                  type="button"
                  className="preset-chip"
                  style={{ whiteSpace: 'nowrap', flexShrink: 0, fontSize: '11.5px', padding: '4px 10px' }}
                  onClick={() => handleSendQuery(chip.query)}
                  disabled={loading}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Messages */}
            <div className="chatbot-messages-minimal">
              {messages.map((msg, i) => (
                <div key={i} className={`chat-bubble ${msg.role}`}>
                  {msg.role === 'assistant' ? renderFormattedMessage(msg.text) : msg.text}
                </div>
              ))}
              {loading && (
                <div className="chat-bubble assistant" style={{ color: 'var(--text-subtle)' }}>
                  Analyzing...
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Row */}
            <form
              className="chatbot-input-row-minimal"
              onSubmit={(e) => {
                e.preventDefault()
                handleSendQuery()
              }}
            >
              <input
                type="text"
                placeholder="Ask about scams, offers, or ATS..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading}
              />
              <button
                type="submit"
                className="btn-primary"
                style={{ height: '38px', padding: '0 14px', flexShrink: 0 }}
                disabled={loading || !input.trim()}
              >
                Send
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
