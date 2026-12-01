import type { ModelInfo, ScanFormState, ScanRecord, SignupProfile, UserProfile, Verdict, CompanyVerification, DomainIntel, ResumeMatchResult, BatchScanItem, BatchScanResponse, TailorChangeItem, KeywordLineOption } from '../types'

const API_BASE = import.meta.env.VITE_API_URL || ''

type ApiErrorBody = {
  error?: string
  message?: string
  detail?: string
}

const parseJson = async <T>(response: Response): Promise<T> => {
  const body = (await response.json().catch(() => ({}))) as T & ApiErrorBody

  if (!response.ok) {
    throw new Error(body.error || body.message || body.detail || 'Request failed.')
  }

  return body
}

const normalizeVerdict = (value: unknown): Verdict => {
  if (value === 'risky' || value === 'caution' || value === 'safe') return value
  return 'safe'
}

export const normalizeScan = (scan: Partial<ScanRecord>): ScanRecord => ({
  ...scan,
  scanId: scan.scanId ?? scan.id,
  verdict: normalizeVerdict(scan.verdict),
  confidence: Number(scan.confidence ?? scan.confidence_score ?? 0),
  red_flags: Array.isArray(scan.red_flags) ? scan.red_flags : [],
  shap_explanation: Array.isArray(scan.shap_explanation) ? scan.shap_explanation : [],
  top_signals: Array.isArray(scan.top_signals) ? scan.top_signals : [],
  input_text: scan.input_text ?? ''
})

export const login = async (email: string, password: string) => {
  return parseJson<{ token: string; user: UserProfile }>(
    await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })
  )
}

export const requestSignupOtp = async (email: string, password: string, profile: SignupProfile) => {
  return parseJson<{ message: string; expiresInMinutes: number; devOtp?: string }>(
    await fetch(`${API_BASE}/api/auth/signup/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        fullName: profile.fullName,
        phone: profile.phone,
        organization: profile.organization,
        role: profile.role,
        usageIntent: profile.usageIntent
      })
    })
  )
}

export const verifySignupOtp = async (email: string, otp: string) => {
  return parseJson<{ token: string; user: UserProfile }>(
    await fetch(`${API_BASE}/api/auth/signup/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp })
    })
  )
}

export const getCurrentUser = async (token: string): Promise<UserProfile> => {
  return parseJson<UserProfile>(
    await fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
  )
}

export const scanPosting = async (token: string, form: ScanFormState) => {
  const response = await fetch(`${API_BASE}/api/scan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      inputText: form.inputText,
      input_text: form.inputText,
      inputType: form.inputType,
      input_type: form.inputType,
      hasCompanyLogo: form.hasCompanyLogo,
      has_company_logo: form.hasCompanyLogo,
      hasQuestions: form.hasQuestions,
      has_questions: form.hasQuestions,
      telecommuting: form.telecommuting,
      salaryRangePresent: form.salaryRangePresent,
      salary_range_present: form.salaryRangePresent,
      jobTitle: form.jobTitle || '',
      job_title: form.jobTitle || '',
      companyName: form.companyName || '',
      company_name: form.companyName || '',
      companyWebsite: form.companyWebsite || '',
      recruiterEmail: form.recruiterEmail || ''
    })
  })

  return normalizeScan(await parseJson<ScanRecord>(response))
}


export const getHistory = async (token: string) => {
  try {
    const response = await fetch(`${API_BASE}/api/scans`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    if (response.ok) {
      const history = await parseJson<ScanRecord[]>(response)
      return Array.isArray(history) ? history.map(normalizeScan) : []
    }
  } catch {}

  try {
    const fallbackRes = await fetch(`${API_BASE}/api/scan/history`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    if (fallbackRes.ok) {
      const history = await parseJson<ScanRecord[]>(fallbackRes)
      return Array.isArray(history) ? history.map(normalizeScan) : []
    }
  } catch {}

  return []
}

export const deleteScan = async (token: string, scanId: number | string) => {
  return parseJson<{ message: string }>(
    await fetch(`${API_BASE}/api/scan/${scanId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    })
  )
}

export const updateScanStatus = async (
  token: string,
  scanId: number | string,
  status: 'none' | 'safe_to_apply' | 'applied' | 'reported_scam' | 'avoided'
) => {
  return parseJson<{ id: number | string; application_status: string }>(
    await fetch(`${API_BASE}/api/scans/${scanId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ status })
    })
  )
}

export const submitFeedback = async (
  token: string,
  scanId: number | string,
  wasCorrect: boolean,
  comment?: string
) => {
  return parseJson<{ message: string }>(
    await fetch(`${API_BASE}/api/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        scan_id: scanId,
        was_correct: wasCorrect,
        comment: comment || ''
      })
    })
  )
}

export const extractUrlText = async (token: string, url: string) => {
  return parseJson<{ url: string; extracted_text: string; word_count: number }>(
    await fetch(`${API_BASE}/api/extract-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ url })
    })
  )
}

export const getModelInfo = async (): Promise<ModelInfo> => {
  return parseJson<ModelInfo>(await fetch(`${API_BASE}/api/model-info`))
}

// Company Verification
export const verifyCompany = async (
  token: string,
  companyName: string,
  website: string
): Promise<CompanyVerification> => {
  return parseJson<CompanyVerification>(
    await fetch(`${API_BASE}/api/verify-company`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ companyName, website })
    })
  )
}

// Domain & Email Intelligence
export const analyzeDomain = async (
  token: string,
  email: string
): Promise<DomainIntel> => {
  return parseJson<DomainIntel>(
    await fetch(`${API_BASE}/api/analyze-domain`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ email })
    })
  )
}

// Profile Management
export const updateProfile = async (
  token: string,
  data: {
    fullName?: string
    phone?: string
    organization?: string
    role?: string
    usageIntent?: string
  }
): Promise<{ message: string; user: UserProfile }> => {
  return parseJson<{ message: string; user: UserProfile }>(
    await fetch(`${API_BASE}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(data)
    })
  )
}

export const changePassword = async (
  token: string,
  currentPassword: string,
  newPassword: string
): Promise<{ message: string }> => {
  return parseJson<{ message: string }>(
    await fetch(`${API_BASE}/api/auth/password`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ currentPassword, newPassword })
    })
  )
}

// Batch Scanner
export const scanBatch = async (
  token: string,
  items: BatchScanItem[]
): Promise<BatchScanResponse> => {
  return parseJson<BatchScanResponse>(
    await fetch(`${API_BASE}/api/scan-batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ items })
    })
  )
}

// Resume Suite & ATS
export const matchResumeWithJD = async (
  token: string,
  resumeText: string,
  jobText: string,
  jobTitle?: string
): Promise<ResumeMatchResult> => {
  return parseJson<ResumeMatchResult>(
    await fetch(`${API_BASE}/api/resume/match-jd`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ resumeText, jobText, jobTitle })
    })
  )
}

export const parseDocumentApi = async (
  fileName: string,
  base64Data: string,
  token?: string
): Promise<{ text: string; wordCount: number; fileName: string }> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`
  return parseJson<{ text: string; wordCount: number; fileName: string }>(
    await fetch(`${API_BASE}/api/resume/parse-document`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ fileName, base64Data })
    })
  )
}

export type PaymentReceipt = {
  order_id: string
  payment_id: string | null
  amount: number
  currency: string
  status: string
  created_at: string
  updated_at?: string
}

export const getPremiumStatus = async (token: string): Promise<{ isPremium: boolean; receipt: PaymentReceipt | null }> => {
  return parseJson<{ isPremium: boolean; receipt: PaymentReceipt | null }>(
    await fetch(`${API_BASE}/api/payments/status`, {
      headers: { Authorization: `Bearer ${token}` }
    })
  )
}

export const createRazorpayOrder = async (
  token: string
): Promise<{
  alreadyPremium?: boolean
  isPremium?: boolean
  mode?: 'razorpay' | 'sandbox_demo'
  orderId?: string
  amount?: number
  currency?: string
  keyId?: string | null
  message?: string
}> => {
  return parseJson(
    await fetch(`${API_BASE}/api/payments/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({})
    })
  )
}

export const verifyRazorpayPayment = async (
  token: string,
  payload: {
    mode?: 'razorpay' | 'sandbox_demo'
    razorpay_order_id: string
    razorpay_payment_id?: string
    razorpay_signature?: string
  }
): Promise<{ verified: boolean; isPremium: boolean; duplicate?: boolean; paymentId: string }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/payments/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    })
  )
}

export const markPaymentFailed = async (
  token: string,
  orderId: string,
  status: 'failed' | 'cancelled'
): Promise<{ ok: boolean }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/payments/failed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ orderId, status })
    })
  )
}

export const exportResumeApi = async (
  token: string,
  payload: {
    templateId: string
    accentHex: string
    paperSize: string
    data: unknown
    renderedBodyHtml: string
  }
): Promise<{ allowed: boolean; html: string }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/resume/export`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    })
  )
}

export type SavedResumeRecord = {
  id: number
  user_id: number
  title: string
  template_id: string
  accent_hex: string
  paper_size: 'A4' | 'Letter'
  builder_data: any
  resume_text?: string
  job_text?: string
  job_title?: string
  ats_score?: number | null
  updated_at?: string
}

export const getSavedResumeApi = async (
  token: string
): Promise<{ saved: SavedResumeRecord | null }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/resume/saved`, {
      headers: { Authorization: `Bearer ${token}` }
    })
  )
}

export const saveResumeApi = async (
  token: string,
  payload: {
    title?: string
    templateId: string
    accentHex: string
    paperSize: 'A4' | 'Letter'
    builderData: any
    resumeText?: string
    jobText?: string
    jobTitle?: string
    atsScore?: number | null
  }
): Promise<{ saved: SavedResumeRecord; message: string }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/resume/saved`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    })
  )
}

export const listSavedResumesApi = async (
  token: string
): Promise<{ profiles: SavedResumeRecord[] }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/resume/saved-list`, {
      headers: { Authorization: `Bearer ${token}` }
    })
  )
}

export const saveNamedResumeApi = async (
  token: string,
  payload: {
    id?: number | string | null
    title: string
    templateId: string
    accentHex: string
    paperSize: 'A4' | 'Letter'
    builderData: any
    resumeText?: string
    jobText?: string
    jobTitle?: string
    atsScore?: number | null
  }
): Promise<{ profile: SavedResumeRecord }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/resume/saved-list`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    })
  )
}

export const deleteSavedResumeApi = async (
  token: string,
  profileId: number | string
): Promise<{ deleted: boolean }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/resume/saved-list/${profileId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    })
  )
}

export const suggestLinesApi = async (
  token: string,
  payload: {
    section: 'summary' | 'experience' | 'projects' | 'skills' | 'achievements'
    targetRole?: string
    currentText?: string
    context?: string
    answers?: string
  }
): Promise<{ needsInfo: boolean; questions?: string[]; options: string[]; mode: 'ai' | 'rules' }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/resume/suggest-lines`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    })
  )
}

export const addKeywordWithAiApi = async (
  token: string,
  payload: {
    keyword: string
    confirmedHasSkill: boolean
    resumeText: string
    jobText: string
    jobTitle?: string
  }
): Promise<{ keyword: string; options: KeywordLineOption[]; mode: 'ai' | 'rules' }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/resume/add-keyword`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    })
  )
}

export const tailorResumeApi = async (
  token: string,
  payload: {
    builderData: any
    jobText?: string
    jobTitle?: string
    regenerateTarget?: { section: string; itemKey: string } | null
  }
): Promise<{ changes: TailorChangeItem[]; mode: 'ai' | 'rules' }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/resume/tailor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    })
  )
}

export const enhanceBulletsApi = async (
  token: string,
  bullets: string[],
  jobText?: string,
  jobTitle?: string,
  summary?: string
): Promise<{ enhanced: string[]; tailoredSummary?: string; mode?: 'ai' | 'rules' }> => {
  return parseJson(
    await fetch(`${API_BASE}/api/resume/enhance-bullets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ bullets, jobText, jobTitle, summary })
    })
  )
}


// AI Security & Career Copilot Chat
export const sendChatMessage = async (
  token: string,
  message: string,
  currentScanContext?: any
): Promise<{ reply: string; timestamp: string }> => {
  return parseJson<{ reply: string; timestamp: string }>(
    await fetch(`${API_BASE}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ message, currentScanContext })
    })
  )
}