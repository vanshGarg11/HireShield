import React from 'react'
import { motion } from 'motion/react'
import { PageContainer } from './ui/PageContainer'
import { PageHeader } from './ui/PageHeader'
import { SpotlightCard } from './ui/MotionPrimitives'
import { IconCheckCircle } from './Icons'

type PricingPageProps = {
  isPremium: boolean
  onBuyPremium: () => void
  onBack: () => void
}

const FREE_FEATURES = [
  'Unlimited Job Scam Scans (Text, URL, PDF)',
  'Domain, MX, SPF/DMARC & Lookalike Intel',
  'Overall ATS Score, Section Scores & Top Issues',
  '2 Free Templates (Clean ATS & Modern) + PDF Export'
]

const PRO_FEATURES = [
  'Full Line-by-Line Resume Review & All Issues',
  'Missing Keyword Suggestions + Add with AI',
  'AI Tailor & Action-Verb Bullet Enhancement',
  'All 9 ATS & Design Resume Templates + PDF Export'
]

export const PricingPage: React.FC<PricingPageProps> = ({ isPremium, onBuyPremium, onBack }) => {
  return (
    <PageContainer maxWidth="960px">
      <div style={{ marginBottom: '12px' }}>
        <button
          type="button"
          className="btn-secondary"
          style={{ height: '32px', fontSize: '13px', padding: '0 12px' }}
          onClick={onBack}
        >
          ← Back
        </button>
      </div>

      <PageHeader
        title="Simple, Transparent Pricing"
        staticSubtitle="Job scam detection and basic ATS checks are always free. Upgrade once for full resume review and all templates."
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '20px', alignItems: 'stretch' }}>
        {/* Free Plan */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="ats-card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '20px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)'
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 600, margin: 0, color: 'var(--text-main)' }}>Free</h3>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  padding: '3px 8px',
                  borderRadius: '999px',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-muted)'
                }}
              >
                FOREVER FREE
              </span>
            </div>

            <div style={{ fontSize: '34px', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.02em', margin: '4px 0 8px' }}>
              ₹0
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 18px', lineHeight: 1.5 }}>
              Everything needed to detect fake job postings and run core ATS checks.
            </p>

            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {FREE_FEATURES.map((feat) => (
                <li key={feat} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  <span style={{ color: 'var(--text-subtle)', marginTop: '2px', flexShrink: 0 }}>
                    <IconCheckCircle size={14} />
                  </span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <button type="button" className="btn-secondary" style={{ height: '38px' }} disabled>
            {isPremium ? 'Included in Pro' : 'Current Plan'}
          </button>
        </motion.div>

        {/* Pro Plan */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
        >
          <SpotlightCard
            className="ats-card"
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '20px',
              background: 'var(--bg-surface)',
              border: '1px solid var(--text-subtle)'
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: 600, margin: 0, color: 'var(--text-main)' }}>HireShield Pro</h3>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: 'var(--text-main)',
                    color: 'var(--bg-surface)'
                  }}
                >
                  <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#10b981' }} />
                  ONE-TIME
                </span>
              </div>

              <div style={{ fontSize: '34px', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.02em', margin: '4px 0 8px' }}>
                ₹99 <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-muted)' }}>one-time</span>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 18px', lineHeight: 1.5 }}>
                Pay once via Razorpay. Lifetime unlock with zero recurring charges.
              </p>

              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {PRO_FEATURES.map((feat) => (
                  <li key={feat} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '13px', color: 'var(--text-main)', lineHeight: 1.45 }}>
                    <span style={{ color: 'var(--safe, #10b981)', marginTop: '2px', flexShrink: 0 }}>
                      <IconCheckCircle size={14} />
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <button
                type="button"
                className="btn-primary"
                style={{ height: '38px', width: '100%' }}
                disabled={isPremium}
                onClick={onBuyPremium}
              >
                {isPremium ? '✓ Premium Active' : 'Buy Premium • ₹99'}
              </button>
              <div style={{ fontSize: '11px', color: 'var(--text-subtle)', textAlign: 'center' }}>
                Secured by Razorpay • Instant activation
              </div>
            </div>
          </SpotlightCard>
        </motion.div>
      </div>

      {/* Compact FAQ Strip */}
      <div
        style={{
          marginTop: '24px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '14px'
        }}
      >
        {[
          {
            q: 'Is it really one-time?',
            a: 'Yes. ₹99 unlocks Pro features permanently on your account with no recurring subscription.'
          },
          {
            q: 'Is Job Scam Detection free?',
            a: 'Yes. Unlimited job scam scans, AI explanations, and domain intel remain 100% free.'
          },
          {
            q: 'How is payment verified?',
            a: 'Payments are processed via Razorpay with server-side HMAC-SHA256 signature verification.'
          }
        ].map((item) => (
          <div
            key={item.q}
            className="ats-card"
            style={{
              padding: '14px 16px',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)'
            }}
          >
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '4px' }}>
              {item.q}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              {item.a}
            </div>
          </div>
        ))}
      </div>
    </PageContainer>
  )
}
