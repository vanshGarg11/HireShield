import { useState } from 'react'
import { motion } from 'motion/react'
import type { AuthStatus, SignupProfile } from '../../types'
import { IconShield, IconAlertTriangle, IconCheckCircle } from '../Icons'
import { ThemeToggle } from '../ThemeToggle'

type SignupPageProps = {
  email: string
  password: string
  profile: SignupProfile
  status: AuthStatus
  loading: boolean
  onEmailChange: (value: string) => void
  onLogin: () => void
  onPasswordChange: (value: string) => void
  onProfileChange: React.Dispatch<React.SetStateAction<SignupProfile>>
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onBackToHome?: () => void
}

const intents = ['Hiring team', 'Job seeker', 'College placement', 'Recruitment agency', 'Security researcher']

export const SignupPage = ({
  email,
  password,
  profile,
  status,
  loading,
  onEmailChange,
  onLogin,
  onPasswordChange,
  onProfileChange,
  onSubmit,
  onBackToHome
}: SignupPageProps) => {
  const [showPassword, setShowPassword] = useState(false)

  const setProfile = <Key extends keyof SignupProfile>(key: Key, value: SignupProfile[Key]) => {
    onProfileChange((current) => ({ ...current, [key]: value }))
  }

  return (
    <div className="auth-viewport">
      <div className="auth-topbar-actions">
        <ThemeToggle />
      </div>

      <motion.div
        className="auth-card-container signup-layout"
        initial={{ opacity: 0, y: 16, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Left Story Panel */}
        <section className="auth-showcase-panel">
          <div className="showcase-header">
            <div className="brand-logo-group">
              <div className="hs-brand-shield-icon">
                <IconShield size={16} color="currentColor" />
              </div>
              <span className="brand-title">HireShield</span>
            </div>
            <span className="pill-tag">Secure Onboarding</span>
          </div>

          <div className="showcase-content">
            <span className="showcase-kicker">OTP-Protected Registration</span>
            <h2>Create your verification workspace</h2>
            <p>
              Join teams, universities, and job seekers protecting applicants from
              predatory fake job offers and identity theft scams.
            </p>

            <div className="signup-flow-tracker">
              <div className="flow-step active">
                <span className="step-num">1</span>
                <div>
                  <strong>Profile Details</strong>
                  <p>Organization &amp; role info</p>
                </div>
              </div>
              <div className="flow-step">
                <span className="step-num">2</span>
                <div>
                  <strong>Email OTP</strong>
                  <p>6-digit code verification</p>
                </div>
              </div>
              <div className="flow-step">
                <span className="step-num">3</span>
                <div>
                  <strong>Live Workspace</strong>
                  <p>Start scanning immediately</p>
                </div>
              </div>
            </div>
          </div>

          <div className="showcase-footer">
            <div className="stat-pill">
              <strong>100%</strong>
              <span>Verified</span>
            </div>
            <div className="stat-pill">
              <strong>Free</strong>
              <span>Standard Tier</span>
            </div>
            <div className="stat-pill">
              <strong>24h</strong>
              <span>Auto-Login</span>
            </div>
          </div>
        </section>

        {/* Right Signup Form */}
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
            <span className="form-eyebrow">New Account</span>
            <h1>Get started with HireShield</h1>
            <p className="form-subtext">We'll send a 6-digit code to verify your email address</p>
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

          <form className="auth-inputs-form signup-grid" onSubmit={onSubmit}>
            <div className="form-field">
              <label htmlFor="signup-name">Full name</label>
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                disabled={loading}
                placeholder="Aarav Sharma"
                required
                value={profile.fullName}
                onChange={(e) => setProfile('fullName', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="signup-phone">Phone number</label>
              <input
                id="signup-phone"
                autoComplete="tel"
                disabled={loading}
                placeholder="+91 98765 43210"
                required
                type="tel"
                value={profile.phone}
                onChange={(e) => setProfile('phone', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="signup-org">Organization / College</label>
              <input
                id="signup-org"
                type="text"
                autoComplete="organization"
                disabled={loading}
                placeholder="Company, University or Self"
                required
                value={profile.organization}
                onChange={(e) => setProfile('organization', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="signup-role">Your Role</label>
              <input
                id="signup-role"
                type="text"
                disabled={loading}
                placeholder="Recruiter, Student, HR..."
                required
                value={profile.role}
                onChange={(e) => setProfile('role', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="signup-email">Email address</label>
              <input
                id="signup-email"
                autoComplete="email"
                disabled={loading}
                placeholder="name@company.com"
                required
                type="email"
                value={email}
                onChange={(e) => onEmailChange(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="signup-password">Create password</label>
              <div className="auth-password-wrap">
                <input
                  id="signup-password"
                  autoComplete="new-password"
                  disabled={loading}
                  minLength={8}
                  placeholder="Min 8 chars (letter + number)"
                  required
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => onPasswordChange(e.target.value)}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword(prev => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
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

            <div className="form-field full-row">
              <label htmlFor="signup-intent">Primary usage intent</label>
              <select
                id="signup-intent"
                disabled={loading}
                value={profile.usageIntent}
                onChange={(e) => setProfile('usageIntent', e.target.value)}
              >
                {intents.map((intent) => (
                  <option key={intent} value={intent}>{intent}</option>
                ))}
              </select>
            </div>

            <motion.button
              className="auth-submit-btn full-row"
              disabled={loading}
              type="submit"
              whileHover={{ scale: loading ? 1 : 1.01 }}
              whileTap={{ scale: loading ? 1 : 0.99 }}
            >
              {loading ? (
                <span className="btn-loading">
                  <span className="mini-spinner" /> Generating verification OTP...
                </span>
              ) : (
                'Send Email Verification Code →'
              )}
            </motion.button>
          </form>

          <div className="form-footer">
            <span>Already have an account?</span>
            <button className="auth-switch-link" onClick={onLogin} type="button">
              Sign in instead
            </button>
          </div>
        </section>
      </motion.div>
    </div>
  )
}
