import { useState, useMemo, useEffect } from 'react'
import { AuthPage } from './components/AuthPage'
import { Dashboard } from './components/Dashboard'
import { LandingPage } from './components/LandingPage'
import {
  deleteScan,
  getCurrentUser,
  getHistory,
  login,
  requestSignupOtp,
  scanPosting,
  updateScanStatus,
  verifySignupOtp
} from './lib/api'
import type {
  AuthMode,
  AuthStatus,
  ScanFormState,
  ScanRecord,
  SignupProfile,
  SignupStage,
  UserProfile
} from './types'
import './style.css'

const initialScanForm: ScanFormState = {
  inputText: '',
  inputType: 'text',
  hasCompanyLogo: 0,
  hasQuestions: 0,
  telecommuting: 0,
  salaryRangePresent: 0,
  jobTitle: '',
  companyName: ''
}

const initialSignupProfile: SignupProfile = {
  fullName: '',
  phone: '',
  organization: '',
  role: '',
  usageIntent: 'Hiring team'
}

const getStoredToken = () => localStorage.getItem('token')

const App = () => {
  const [token, setToken] = useState<string | null>(() => getStoredToken())
  const [user, setUser] = useState<UserProfile | null>(null)
  const [unauthView, setUnauthView] = useState<'landing' | 'auth'>('landing')
  const [authMode, setAuthMode] = useState<AuthMode>('login')
  const [signupStage, setSignupStage] = useState<SignupStage>('details')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [signupProfile, setSignupProfile] = useState<SignupProfile>(initialSignupProfile)
  const [authStatus, setAuthStatus] = useState<AuthStatus>({ type: 'idle', message: '' })
  const [authLoading, setAuthLoading] = useState(false)

  const [scanForm, setScanForm] = useState<ScanFormState>(initialScanForm)
  const [currentScan, setCurrentScan] = useState<ScanRecord | null>(null)
  const [history, setHistory] = useState<ScanRecord[]>([])
  const [scanLoading, setScanLoading] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [scanError, setScanError] = useState('')

  const scanStats = useMemo(() => {
    const total = history.length
    const risky = history.filter((scan) => scan.verdict === 'risky').length
    const caution = history.filter((scan) => scan.verdict === 'caution').length
    const safe = history.filter((scan) => scan.verdict === 'safe').length
    const avgConfidence =
      total === 0
        ? 0
        : Math.round(history.reduce((sum, scan) => sum + (Number(scan.confidence) || 0), 0) / total)

    return { total, risky, caution, safe, avgConfidence }
  }, [history])

  // Fetch user profile and history when token is present
  useEffect(() => {
    if (!token) {
      setUser(null)
      return
    }

    let isActive = true
    setHistoryLoading(true)

    getCurrentUser(token)
      .then((profile) => {
        if (isActive) setUser(profile)
      })
      .catch(() => {
        // Fallback user if profile fetch fails
      })

    getHistory(token)
      .then((items) => {
        if (isActive) {
          setHistory(items)
          // Do not auto-populate stale previous scan into the scanner when form is empty
        }
      })
      .catch(() => {
        if (isActive) setScanError('Could not load scan history. New scans will still appear here.')
      })
      .finally(() => {
        if (isActive) setHistoryLoading(false)
      })

    return () => {
      isActive = false
    }
  }, [token])

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthLoading(true)
    setAuthStatus({ type: 'idle', message: '' })

    try {
      if (authMode === 'signup' && signupStage === 'details') {
        const response = await requestSignupOtp(email, password, signupProfile)
        setSignupStage('otp')
        setAuthStatus({
          type: 'success',
          message: response.devOtp
            ? `OTP generated: ${response.devOtp}`
            : `${response.message} Code expires in ${response.expiresInMinutes} minutes.`
        })
        return
      }

      const response =
        authMode === 'login'
          ? await login(email, password)
          : await verifySignupOtp(email, otp)

      localStorage.setItem('token', response.token)
      setToken(response.token)
      setUser(response.user || null)
      setEmail('')
      setPassword('')
      setOtp('')
      setSignupProfile(initialSignupProfile)
      setSignupStage('details')
      setAuthStatus({ type: 'success', message: 'Signed in successfully.' })
    } catch (error) {
      setAuthStatus({
        type: 'error',
        message: error instanceof Error ? error.message : 'Authentication failed.'
      })
    } finally {
      setAuthLoading(false)
    }
  }

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) return
    if (!scanForm.jobTitle?.trim() || !scanForm.companyName?.trim()) {
      setScanError('Job Title (Role) and Company Name are both required before scanning.')
      return
    }
    if (!scanForm.inputText.trim() || scanForm.inputText.trim().length < 20) {
      setScanError('Please enter at least 20 characters of job description text or upload a document.')
      return
    }

    setScanLoading(true)
    setScanError('')

    try {
      const scan = await scanPosting(token, scanForm)
      setCurrentScan(scan)
      setHistory((items) => [scan, ...items.filter((item) => item.scanId !== scan.scanId)].slice(0, 30))
    } catch (error) {
      setScanError(error instanceof Error ? error.message : 'Scan failed.')
    } finally {
      setScanLoading(false)
    }
  }

  const handleDeleteScan = async (scanId: number | string) => {
    if (!token) return
    try {
      await deleteScan(token, scanId)
      setHistory((items) => items.filter((item) => (item.scanId ?? item.id) !== scanId))
      if ((currentScan?.scanId ?? currentScan?.id) === scanId) {
        setCurrentScan(null)
      }
    } catch {
      // Still update UI list locally
      setHistory((items) => items.filter((item) => (item.scanId ?? item.id) !== scanId))
      if ((currentScan?.scanId ?? currentScan?.id) === scanId) {
        setCurrentScan(null)
      }
    }
  }

  const handleUpdateScanStatus = async (
    scanId: number | string,
    status: 'none' | 'safe_to_apply' | 'applied' | 'reported_scam' | 'avoided'
  ) => {
    setHistory((items) =>
      items.map((item) => ((item.scanId ?? item.id) === scanId ? { ...item, application_status: status } : item))
    )
    if (currentScan && (currentScan.scanId ?? currentScan.id) === scanId) {
      setCurrentScan((prev) => (prev ? { ...prev, application_status: status } : prev))
    }
    if (!token) return
    try {
      await updateScanStatus(token, scanId, status)
    } catch {
      // Non-blocking optimistic UI update
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    setToken(null)
    setUser(null)
    setHistory([])
    setCurrentScan(null)
    setScanError('')
    setAuthStatus({ type: 'idle', message: '' })
    setUnauthView('landing')
  }

  const handleModeChange = (mode: AuthMode) => {
    setAuthMode(mode)
    setSignupStage('details')
    setOtp('')
    if (mode === 'login') setSignupProfile(initialSignupProfile)
    setAuthStatus({ type: 'idle', message: '' })
  }

  const handleSelectScan = (scan: ScanRecord) => {
    setCurrentScan(scan)
    const text = scan.input_text || ''
    let title = (scan as any).job_title || ''
    let company = (scan as any).company_name || ''
    if (!title) {
      const titleMatch = text.match(/(?:Job Title|Title|Position|Role):\s*([^\n\r]+)/i)
      if (titleMatch) title = titleMatch[1].trim()
    }
    if (!company) {
      const compMatch = text.match(/(?:Company Name|Company|Employer|Organization):\s*([^\n\r]+)/i)
      if (compMatch) company = compMatch[1].trim()
    }

    setScanForm(prev => ({
      ...prev,
      inputText: text,
      inputType: scan.input_type || 'text',
      jobTitle: title || prev.jobTitle || '',
      companyName: company || prev.companyName || '',
      hasCompanyLogo: (scan as any).has_company_logo ?? (scan as any).hasCompanyLogo ?? prev.hasCompanyLogo ?? 1,
      hasQuestions: (scan as any).has_questions ?? (scan as any).hasQuestions ?? prev.hasQuestions ?? 1,
      telecommuting: (scan as any).telecommuting ?? prev.telecommuting ?? 0,
      salaryRangePresent: (scan as any).salary_range_present ?? (scan as any).salaryRangePresent ?? prev.salaryRangePresent ?? 0
    }))
  }

  const renderView = () => {
    if (!token) {
      if (unauthView === 'landing') {
        return (
          <LandingPage
            onOpenAuth={(mode) => {
              handleModeChange(mode)
              setUnauthView('auth')
            }}
            onPreloadScan={(text) => {
              setScanForm((prev) => ({
                ...prev,
                inputText: text,
                inputType: text.startsWith('http') ? 'url' : 'text'
              }))
            }}
          />
        )
      }

      return (
        <AuthPage
          authMode={authMode}
          email={email}
          otp={otp}
          password={password}
          profile={signupProfile}
          signupStage={signupStage}
          status={authStatus}
          loading={authLoading}
          onBackToSignupDetails={() => {
            setSignupStage('details')
            setOtp('')
            setAuthStatus({ type: 'idle', message: '' })
          }}
          onEmailChange={setEmail}
          onModeChange={handleModeChange}
          onOtpChange={setOtp}
          onPasswordChange={setPassword}
          onProfileChange={setSignupProfile}
          onSubmit={handleAuthSubmit}
          onBackToHome={() => setUnauthView('landing')}
        />
      )
    }

    return (
      <Dashboard
        currentScan={currentScan}
        user={user}
        token={token}
        form={scanForm}
        history={history}
        historyLoading={historyLoading}
        loading={scanLoading}
        scanError={scanError}
        stats={scanStats}
        onFormChange={setScanForm}
        onLogout={handleLogout}
        onSelectScan={handleSelectScan}
        onDeleteScan={handleDeleteScan}
        onUpdateScanStatus={handleUpdateScanStatus}
        onSubmit={handleScanSubmit}
        onUserUpdate={setUser}
      />
    )
  }

  return renderView()
}

export default App