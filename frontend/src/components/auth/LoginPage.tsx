import { useState } from 'react'
import { motion } from 'motion/react'
import type { AuthStatus } from '../../types'
import { IconShield, IconZap, IconCheckCircle, IconSearch, IconAlertTriangle } from '../Icons'
import { ThemeToggle } from '../ThemeToggle'

type LoginPageProps = {
  email: string
  password: string
  status: AuthStatus
  loading: boolean
  onEmailChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onSignup: () => void
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onBackToHome?: () => void
}

const FEATURES = [
  {
    icon: IconZap,
    title: 'Instant Risk Scoring',
    desc: 'TF-IDF NLP vectorization + ML neural classification',
  },
  {
    icon: IconShield,
    title: '96.04% Verified Accuracy',
    desc: 'Trained on authentic vs fraudulent EMSCAD dataset',
  },
  {
    icon: IconSearch,
    title: 'Red Flag Heuristics',
    desc: 'Highlights fee demands, check scams & Telegram schemes',
  },
]

export const LoginPage = ({
  email,
  password,
  status,
  loading,
  onEmailChange,
  onPasswordChange,
  onSignup,
  onSubmit,
  onBackToHome
}: LoginPageProps) => {
  const [showPassword, setShowPassword] = useState(false)

  return (
    <div className="auth-viewport">
      <div className="auth-topbar-actions">
        <ThemeToggle />
      </div>

      <motion.div
        className="auth-card-container"
        initial={{ opacity: 0, y: 16, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Left Feature Showcase */}
        <section className="auth-showcase-panel">
          <div className="showcase-header">
            <div className="brand-logo-group">
              <div className="hs-brand-shield-icon">
                <IconShield size={16} color="currentColor" />
              </div>
              <span className="brand-title">HireShield</span>
            </div>
            <span className="pill-tag">AI Protection</span>
          </div>

          <div className="showcase-content">
            <span className="showcase-kicker">Recruitment Fraud Defense</span>
            <h2>Detect fake jobs &amp; phishing scams with AI</h2>
            <p>
              Evaluate job descriptions and offer letters against 17,800+ recruitment fraud patterns,
              salary anomalies, and wire-transfer red flags.
            </p>

            <div className="showcase-features">
              {FEATURES.map((item, idx) => {
                const Icon = item.icon
                return (
                  <motion.div
                    key={item.title}
                    className="feature-item"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.12 + idx * 0.07, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="feature-icon-badge">
                      <Icon size={15} color="currentColor" />
                    </div>
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.desc}</p>
                    </div>
                  </motion.div>
                )
              })}
            </div>
          </div>

          <div className="showcase-footer">
            <div className="stat-pill">
              <strong>96.0%</strong>
              <span>Accuracy</span>
            </div>
            <div className="stat-pill">
              <strong>89.6%</strong>
              <span>Scam Recall</span>
            </div>
            <div className="stat-pill">
              <strong>&lt;1s</strong>
              <span>Analysis</span>
            </div>
          </div>
        </section>

        {/* Right Form Card */}
        <section className="auth-form-panel">
          {onBackToHome && (
            <button
              type="button"
              onClick={onBackToHome}
              className="auth-back-btn"
            >
              ← Back to Home
            </button>
          )}
          <div className="form-header">
            <span className="form-eyebrow">Account Access</span>
            <h1>Welcome back</h1>
            <p className="form-subtext">Sign in to access your HireShield security workspace</p>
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
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                disabled={loading}
                placeholder="name@company.com"
                required
                value={email}
                onChange={(e) => onEmailChange(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="login-password">Password</label>
              <div className="auth-password-wrap">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={loading}
                  minLength={4}
                  placeholder="Enter your password"
                  required
                  value={password}
                  onChange={(e) => onPasswordChange(e.target.value)}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword(prev => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <motion.button
              className="auth-submit-btn"
              disabled={loading || !email.trim() || !password.trim()}
              type="submit"
              whileHover={{ scale: loading ? 1 : 1.01 }}
              whileTap={{ scale: loading ? 1 : 0.99 }}
            >
              {loading ? (
                <span className="btn-loading">
                  <span className="mini-spinner" /> Signing in...
                </span>
              ) : (
                'Sign in to Dashboard →'
              )}
            </motion.button>
          </form>

          <div className="form-footer">
            <span>New to HireShield?</span>
            <button className="auth-switch-link" onClick={onSignup} type="button">
              Create an OTP-verified account
            </button>
          </div>
        </section>
      </motion.div>
    </div>
  )
}
