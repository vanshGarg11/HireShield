import { useState } from 'react'
import type { UserProfile, ScanStats } from '../types'
import { updateProfile, changePassword, type PaymentReceipt } from '../lib/api'
import { PageContainer } from './ui/PageContainer'
import { PageHeader } from './ui/PageHeader'
import { CountUp } from './ui/MotionPrimitives'

type ProfilePageProps = {
  user: UserProfile | null
  token: string
  stats: ScanStats
  isPremium?: boolean
  receipt?: PaymentReceipt | null
  onOpenUpgrade?: () => void
  onUserUpdate: (updatedUser: UserProfile) => void
  onThemeToggle?: () => void
  currentTheme?: 'dark' | 'light'
}

export const ProfilePage = ({
  user,
  token,
  stats,
  isPremium = false,
  receipt = null,
  onOpenUpgrade,
  onUserUpdate
}: ProfilePageProps) => {
  // Profile Form state
  const [fullName, setFullName] = useState(user?.fullName || user?.full_name || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [organization, setOrganization] = useState(user?.organization || '')
  const [role, setRole] = useState(user?.role || '')

  const [profileSaving, setProfileSaving] = useState(false)
  const [profileSuccess, setProfileSuccess] = useState('')
  const [profileError, setProfileError] = useState('')
  const [copiedEmail, setCopiedEmail] = useState(false)

  // Password Form state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordSuccess, setPasswordSuccess] = useState('')
  const [passwordError, setPasswordError] = useState('')

  // Webhook state
  const [webhookUrl, setWebhookUrl] = useState(() => localStorage.getItem('jobverify_webhook_url') || '')
  const [webhookNotice, setWebhookNotice] = useState('')

  const handleCopyEmail = () => {
    if (!user?.email) return
    navigator.clipboard.writeText(user.email)
    setCopiedEmail(true)
    setTimeout(() => setCopiedEmail(false), 2000)
  }

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileSaving(true)
    setProfileSuccess('')
    setProfileError('')

    try {
      const res = await updateProfile(token, {
        fullName,
        phone,
        organization,
        role,
        usageIntent: user?.usage_intent || 'Hiring team'
      })
      if (res.user) {
        onUserUpdate(res.user)
      }
      setProfileSuccess('Profile saved successfully.')
      setTimeout(() => setProfileSuccess(''), 4000)
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to update profile.')
    } finally {
      setProfileSaving(false)
    }
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword || !newPassword) {
      setPasswordError('Please fill in both current and new password.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.')
      return
    }

    setPasswordSaving(true)
    setPasswordSuccess('')
    setPasswordError('')

    try {
      await changePassword(token, currentPassword, newPassword)
      setPasswordSuccess('Password changed successfully.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setTimeout(() => setPasswordSuccess(''), 4000)
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to change password.')
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleSaveWebhook = () => {
    localStorage.setItem('jobverify_webhook_url', webhookUrl.trim())
    setWebhookNotice('Webhook saved.')
    setTimeout(() => setWebhookNotice(''), 3000)
  }

  return (
    <PageContainer maxWidth="960px">
      <PageHeader
        title="Account & Settings"
        subtitlePrefix="Manage your personal credentials, threat alert notifications, and"
        rotatingPhrases={['audit quotas', 'active sessions', 'custom webhooks', 'export preferences']}
        subtitleSuffix="."
      />

      {/* ── Stats as a Plain Row of Numbers with Small Labels ── */}
      <div className="profile-stats-row">
        <div className="profile-stat-item">
          <small>Total Scans</small>
          <strong className="tabular-nums">
            <CountUp to={stats.total} duration={0.6} />
          </strong>
        </div>
        <div className="profile-stat-item">
          <small>Scams Flagged</small>
          <strong className="tabular-nums" style={{ color: 'var(--danger)' }}>
            <CountUp to={stats.risky} duration={0.6} />
          </strong>
        </div>
        <div className="profile-stat-item">
          <small>Caution</small>
          <strong className="tabular-nums" style={{ color: 'var(--warn)' }}>
            <CountUp to={stats.caution} duration={0.6} />
          </strong>
        </div>
        <div className="profile-stat-item">
          <small>Verified Safe</small>
          <strong className="tabular-nums" style={{ color: 'var(--safe)' }}>
            <CountUp to={stats.safe} duration={0.6} />
          </strong>
        </div>
      </div>

      {/* ── Section 1: Profile Details (2-column rows: label left, input right) ── */}
      <div className="settings-section">
        <h3 className="settings-section-title">Profile information</h3>
        <p className="settings-section-sub">Update your contact information and organization affiliation.</p>

        <form onSubmit={handleProfileSubmit}>
          <div className="settings-row">
            <div>
              <div className="settings-label">Email address</div>
              <div className="settings-desc">Used for authentication and notifications</div>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="email"
                value={user?.email || ''}
                readOnly
                disabled
                style={{ opacity: 0.7 }}
              />
              <button type="button" className="btn-secondary" onClick={handleCopyEmail}>
                {copiedEmail ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="settings-row">
            <div>
              <div className="settings-label">Plan &amp; Billing</div>
              <div className="settings-desc">Razorpay one-time premium status</div>
            </div>
            <div>
              {isPremium ? (
                <div
                  style={{
                    background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(15, 23, 42, 0.45) 100%)',
                    border: '1px solid rgba(16, 185, 129, 0.32)',
                    borderRadius: '10px',
                    padding: '14px 16px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: receipt ? '12px' : 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          width: '20px',
                          height: '20px',
                          borderRadius: '999px',
                          background: 'rgba(16, 185, 129, 0.2)',
                          color: 'var(--safe)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '11px',
                          fontWeight: 800
                        }}
                      >
                        ✓
                      </span>
                      <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-main)' }}>
                        HireShield Pro Active
                      </span>
                    </div>
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 700,
                        letterSpacing: '0.05em',
                        padding: '3px 9px',
                        borderRadius: '999px',
                        background: 'rgba(16, 185, 129, 0.15)',
                        border: '1px solid rgba(16, 185, 129, 0.35)',
                        color: 'var(--safe)'
                      }}
                    >
                      ONE-TIME · ₹99
                    </span>
                  </div>

                  {receipt && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                        gap: '10px 14px',
                        paddingTop: '10px',
                        borderTop: '1px solid rgba(148, 163, 184, 0.14)',
                        fontSize: '12px'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-subtle)', marginBottom: '2px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Order ID</div>
                        <code style={{ color: 'var(--text-main)', fontSize: '11.5px', wordBreak: 'break-all' }}>{receipt.order_id}</code>
                      </div>
                      {receipt.payment_id && (
                        <div>
                          <div style={{ fontSize: '10.5px', color: 'var(--text-subtle)', marginBottom: '2px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Payment ID</div>
                          <code style={{ color: 'var(--text-main)', fontSize: '11.5px', wordBreak: 'break-all' }}>{receipt.payment_id}</code>
                        </div>
                      )}
                      <div>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-subtle)', marginBottom: '2px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Amount &amp; Status</div>
                        <span style={{ color: 'var(--text-main)', fontWeight: 500 }}>
                          ₹{(receipt.amount / 100).toFixed(0)} {receipt.currency}
                        </span>{' '}
                        <span style={{ color: 'var(--safe)', fontWeight: 600 }}>• {receipt.status}</span>
                      </div>
                      <div>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-subtle)', marginBottom: '2px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Activated On</div>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {new Date(receipt.updated_at || receipt.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Free Plan</span>
                  {onOpenUpgrade && (
                    <button type="button" className="btn-primary" style={{ height: '32px', fontSize: '12px' }} onClick={onOpenUpgrade}>
                      Buy Premium ₹99
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="settings-row">
            <div>
              <div className="settings-label">Full name</div>
              <div className="settings-desc">Your display name</div>
            </div>
            <div>
              <input
                type="text"
                placeholder="e.g. Alex Mercer"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          </div>

          <div className="settings-row">
            <div>
              <div className="settings-label">Phone number</div>
              <div className="settings-desc">Optional contact number</div>
            </div>
            <div>
              <input
                type="tel"
                placeholder="e.g. +1 (555) 019-2831"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="settings-row">
            <div>
              <div className="settings-label">Organization</div>
              <div className="settings-desc">Company or institution</div>
            </div>
            <div>
              <input
                type="text"
                placeholder="e.g. Acme Corp"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
              />
            </div>
          </div>

          <div className="settings-row">
            <div>
              <div className="settings-label">Role</div>
              <div className="settings-desc">Job function or title</div>
            </div>
            <div>
              <input
                type="text"
                placeholder="e.g. Engineering Lead"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
            </div>
          </div>

          {profileError && <div className="notice error" style={{ marginTop: '14px' }}>{profileError}</div>}
          {profileSuccess && <div className="notice success" style={{ marginTop: '14px' }}>{profileSuccess}</div>}

          <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn-primary" disabled={profileSaving}>
              {profileSaving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>

      {/* ── Section 2: Change Password (2-column rows) ── */}
      <div className="settings-section">
        <h3 className="settings-section-title">Change password</h3>
        <p className="settings-section-sub">Ensure your account uses a secure password.</p>

        <form onSubmit={handlePasswordSubmit}>
          <div className="settings-row">
            <div>
              <div className="settings-label">Current password</div>
              <div className="settings-desc">Verify current credentials</div>
            </div>
            <div>
              <input
                type="password"
                placeholder="••••••••"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
          </div>

          <div className="settings-row">
            <div>
              <div className="settings-label">New password</div>
              <div className="settings-desc">Minimum 6 characters</div>
            </div>
            <div>
              <input
                type="password"
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>

          <div className="settings-row">
            <div>
              <div className="settings-label">Confirm new password</div>
              <div className="settings-desc">Repeat new password</div>
            </div>
            <div>
              <input
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>

          {passwordError && <div className="notice error" style={{ marginTop: '14px' }}>{passwordError}</div>}
          {passwordSuccess && <div className="notice success" style={{ marginTop: '14px' }}>{passwordSuccess}</div>}

          <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn-primary" disabled={passwordSaving}>
              {passwordSaving ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      </div>

      {/* ── Section 3: Webhook Integration ── */}
      <div className="settings-section">
        <h3 className="settings-section-title">Alert webhook</h3>
        <p className="settings-section-sub">Receive instant notifications in Slack or Discord for flagged scam postings.</p>

        <div className="settings-row">
          <div>
            <div className="settings-label">Webhook URL</div>
            <div className="settings-desc">Discord or Slack incoming webhook</div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="url"
              placeholder="https://discord.com/api/webhooks/..."
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
            />
            <button type="button" className="btn-secondary" onClick={handleSaveWebhook}>
              Save
            </button>
          </div>
        </div>

        {webhookNotice && (
          <div className="notice success" style={{ marginTop: '12px' }}>
            {webhookNotice}
          </div>
        )}
      </div>
    </PageContainer>
  )
}
