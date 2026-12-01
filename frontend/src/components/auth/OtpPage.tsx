import { motion } from 'motion/react'
import type { AuthStatus } from '../../types'
import { IconShield, IconAlertTriangle, IconCheckCircle } from '../Icons'
import { ThemeToggle } from '../ThemeToggle'

type OtpPageProps = {
  email: string
  otp: string
  status: AuthStatus
  loading: boolean
  onBack: () => void
  onOtpChange: (value: string) => void
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
}

export const OtpPage = ({
  email,
  otp,
  status,
  loading,
  onBack,
  onOtpChange,
  onSubmit
}: OtpPageProps) => (
  <div className="auth-viewport">
    <div className="auth-topbar-actions">
      <ThemeToggle />
    </div>

    <motion.div
      className="auth-card-container single-panel-layout"
      initial={{ opacity: 0, y: 16, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      <section className="auth-form-panel otp-panel">
        <div className="form-header centered">
          <div className="brand-logo-group centered">
            <div className="hs-brand-shield-icon large">
              <IconShield size={20} color="currentColor" />
            </div>
            <span className="brand-title">HireShield</span>
          </div>
          <span className="form-eyebrow">Security Verification</span>
          <h1>Enter your 6-digit code</h1>
          <p className="form-subtext">
            We sent a one-time verification code to:
          </p>
          <div className="email-target-pill">
            <span>{email}</span>
          </div>
        </div>

        {status.message && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className={`status-alert ${status.type}`}
          >
            <span className="alert-icon">
              {status.type === 'error'
                ? <IconAlertTriangle size={15} color="#ef4444" />
                : <IconCheckCircle size={15} color="#10b981" />}
            </span>
            <span>{status.message}</span>
          </motion.div>
        )}

        <form className="auth-inputs-form" onSubmit={onSubmit}>
          <div className="form-field">
            <label htmlFor="otp-input-field">6-Digit Verification Code</label>
            <input
              id="otp-input-field"
              autoComplete="one-time-code"
              className="otp-code-input"
              disabled={loading}
              inputMode="numeric"
              maxLength={6}
              placeholder="••••••"
              required
              type="text"
              value={otp}
              onChange={(e) => onOtpChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>

          <motion.button
            className="auth-submit-btn"
            disabled={loading || otp.length !== 6}
            type="submit"
            whileHover={{ scale: loading ? 1 : 1.01 }}
            whileTap={{ scale: loading ? 1 : 0.99 }}
          >
            {loading ? (
              <span className="btn-loading">
                <span className="mini-spinner" /> Verifying OTP...
              </span>
            ) : (
              'Verify & Open Workspace →'
            )}
          </motion.button>
        </form>

        <div className="form-footer centered">
          <button className="auth-back-btn" style={{ marginBottom: 0 }} disabled={loading} onClick={onBack} type="button">
            ← Change email or profile details
          </button>
        </div>
      </section>
    </motion.div>
  </div>
)
