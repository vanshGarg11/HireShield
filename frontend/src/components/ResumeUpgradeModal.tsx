import React, { useState } from 'react'
import { createRazorpayOrder, verifyRazorpayPayment, markPaymentFailed } from '../lib/api'

type ResumeUpgradeModalProps = {
  isOpen: boolean
  token: string
  isPremium: boolean
  reason?: string
  onClose: () => void
  onUnlocked: () => void
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void
      on?: (event: string, cb: () => void) => void
    }
  }
}

const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

export const ResumeUpgradeModal: React.FC<ResumeUpgradeModalProps> = ({
  isOpen,
  token,
  isPremium,
  reason,
  onClose,
  onUnlocked
}) => {
  const [paying, setPaying] = useState(false)
  const [paymentError, setPaymentError] = useState('')

  if (!isOpen) return null

  const handleRazorpayCheckout = async () => {
    setPaying(true)
    setPaymentError('')
    try {
      const order = await createRazorpayOrder(token)

      if (order.alreadyPremium) {
        onUnlocked()
        return
      }

      if (order.mode === 'sandbox_demo' || !order.keyId) {
        const verified = await verifyRazorpayPayment(token, {
          mode: 'sandbox_demo',
          razorpay_order_id: order.orderId || '',
          razorpay_payment_id: `pay_demo_${Date.now()}`
        })
        if (verified.verified && verified.isPremium) {
          onUnlocked()
        }
        return
      }

      const loaded = await loadRazorpayScript()
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay Checkout. Check your internet connection.')
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'HireShield Pro Resume Suite',
        description: '₹99 One-Time — All 8 Premium Templates + Bullet Enhancement',
        order_id: order.orderId,
        theme: { color: '#2563eb' },
        handler: async (response: {
          razorpay_order_id: string
          razorpay_payment_id: string
          razorpay_signature: string
        }) => {
          try {
            const verified = await verifyRazorpayPayment(token, {
              mode: 'razorpay',
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            })
            if (verified.verified && verified.isPremium) {
              onUnlocked()
            }
          } catch (err) {
            setPaymentError(err instanceof Error ? err.message : 'Payment verification failed.')
          } finally {
            setPaying(false)
          }
        },
        modal: {
          ondismiss: async () => {
            if (order.orderId) {
              await markPaymentFailed(token, order.orderId, 'cancelled').catch(() => {})
            }
            setPaymentError('Payment cancelled. You can retry anytime.')
            setPaying(false)
          }
        }
      })

      if (typeof rzp.on === 'function') {
        rzp.on('payment.failed', async () => {
          if (order.orderId) {
            await markPaymentFailed(token, order.orderId, 'failed').catch(() => {})
          }
          setPaymentError('Payment failed in Razorpay. Please try another payment method.')
          setPaying(false)
        })
      }

      rzp.open()
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Failed to start Razorpay checkout.')
      setPaying(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(10, 14, 23, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px'
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '680px',
          padding: '28px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '18px' }}>
          <div>
            <button
              type="button"
              className="btn-ghost"
              style={{ height: '28px', padding: '0 8px', fontSize: '12px', marginBottom: '8px' }}
              onClick={() => {
                if (paying) {
                  const ok = window.confirm('A payment is currently in progress. Cancel and go back?')
                  if (!ok) return
                }
                onClose()
              }}
            >
              ← Back
            </button>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '10px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
                color: 'var(--text-main)',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                borderRadius: '999px',
                padding: '3px 9px',
                marginBottom: '8px'
              }}
            >
              <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#10b981' }} />
              Pro Resume Suite • Powered by Razorpay
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
              Unlock All 8 Premium Templates &amp; Bullet Enhancement
            </h2>
            {reason && (
              <p style={{ fontSize: '13px', color: 'var(--warn)', margin: '6px 0 0' }}>
                {reason}
              </p>
            )}
            {paymentError && (
              <p style={{ fontSize: '13px', color: 'var(--danger)', margin: '6px 0 0' }}>
                {paymentError}
              </p>
            )}
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} style={{ fontSize: '13px' }}>
            Close
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
          {/* Free Plan */}
          <div
            style={{
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              padding: '18px',
              background: 'var(--bg-subtle)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '14px'
            }}
          >
            <div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>Free Plan</div>
              <div style={{ fontSize: '26px', fontWeight: 800, color: 'var(--text-main)', margin: '6px 0' }}>₹0</div>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '0 0 12px' }}>
                Classic &amp; Modern ATS-safe templates + watermarked preview of Premium layouts.
              </p>
              <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.7 }}>
                <li>Classic &amp; Modern (Edit + PDF)</li>
                <li>Preview all 8 Premium templates</li>
                <li>Unified ATS Scoring &amp; Diagnostics</li>
              </ul>
            </div>
            <button type="button" className="btn-secondary" disabled>
              {isPremium ? 'Included' : 'Current Plan'}
            </button>
          </div>

          {/* Pro One-Time Plan */}
          <div
            style={{
              border: '1px solid var(--text-subtle)',
              borderRadius: 'var(--radius)',
              padding: '18px',
              background: 'var(--bg-subtle)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '14px'
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-main)' }}>Pro Unlock</span>
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: '999px',
                    background: 'var(--text-main)',
                    color: 'var(--bg-surface)'
                  }}
                >
                  ONE-TIME
                </span>
              </div>
              <div style={{ fontSize: '26px', fontWeight: 800, color: 'var(--text-main)', margin: '6px 0' }}>
                ₹99 <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-subtle)' }}>lifetime</span>
              </div>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '0 0 12px' }}>
                One-time payment verified by Razorpay. No recurring fees.
              </p>
              <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.7 }}>
                <li>All 9 ATS &amp; Design Templates (Edit + PDF)</li>
                <li>1-Click Bullet Verb Enhancement</li>
                <li>A4 &amp; Letter Selectable-Text PDF Export</li>
                <li>No watermark</li>
              </ul>
            </div>
            <button
              type="button"
              className="btn-primary"
              disabled={isPremium || paying}
              onClick={handleRazorpayCheckout}
            >
              {paying ? 'Opening Razorpay...' : isPremium ? '✓ Premium Unlocked' : 'Pay ₹99 via Razorpay'}
            </button>
          </div>
        </div>

        <p style={{ fontSize: '11px', color: 'var(--text-subtle)', margin: '14px 0 0', textAlign: 'center' }}>
          Secured by Razorpay HMAC-SHA256 verification. (Runs in local test mode when RAZORPAY_KEY_ID is not set in backend/.env.)
        </p>
      </div>
    </div>
  )
}
