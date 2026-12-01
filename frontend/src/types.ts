export type AuthMode = 'login' | 'signup'

export type SignupStage = 'details' | 'otp'

export type SignupProfile = {
  fullName: string
  phone: string
  organization: string
  role: string
  usageIntent: string
}

export type UserProfile = {
  id: number
  email: string
  fullName?: string
  full_name?: string
  phone?: string
  organization?: string
  role?: string
  usage_intent?: string
  created_at?: string
}

export type AuthStatus = {
  type: 'idle' | 'success' | 'error'
  message: string
}

export type InputType = 'text' | 'url' | 'pdf'

export type Verdict = 'safe' | 'caution' | 'risky'

export type ExplanationSignal = {
  feature: string
  weight: number
  type: 'text_term' | 'metadata'
}

export type ScanFormState = {
  inputText: string
  inputType: InputType
  hasCompanyLogo: 0 | 1
  hasQuestions: 0 | 1
  telecommuting: 0 | 1
  salaryRangePresent: 0 | 1
  jobTitle?: string
  companyName?: string
  companyWebsite?: string
  recruiterEmail?: string
}

export type ScanRecord = {
  scanId?: number | string
  id?: number | string
  input_text?: string
  input_type?: InputType
  verdict: Verdict
  verdict_label?: 'Likely Genuine' | 'Suspicious' | 'Likely Fake'
  confidence: number
  confidence_score?: number
  risk_score?: number | null
  employer_verified?: boolean
  disclaimer?: string
  application_status?: 'none' | 'safe_to_apply' | 'applied' | 'reported_scam' | 'avoided'
  is_fake?: boolean
  fake_probability?: number
  real_probability?: number
  red_flags?: string[]
  green_flags?: string[]
  shap_explanation?: string[]
  top_signals?: ExplanationSignal[]
  ai_analysis?: {
    model?: string
    summary: string
    highlighted_phrases?: Array<{
      phrase: string
      category: 'payment_request' | 'unrealistic_salary' | 'free_email' | 'vague_role' | 'urgency_pressure' | 'sensitive_documents' | 'other'
      explanation: string
    }>
    genuine_signals?: string[]
    next_steps?: string[]
    verification_checks?: string[]
    recruiter_questions?: string[]
    recruiter_reply?: string
    disclaimer?: string
  } | null
  savedAt?: string
  created_at?: string
}

export type ScanStats = {
  total: number
  risky: number
  caution: number
  safe: number
  avgConfidence: number
}

export type PresetJob = {
  title: string
  badge: 'Safe' | 'Risky' | 'Caution'
  description: string
  text: string
  hasCompanyLogo: 0 | 1
  hasQuestions: 0 | 1
  telecommuting: 0 | 1
  salaryRangePresent: 0 | 1
}

export type ModelInfo = {
  algorithm: string
  accuracy: number
  recall_fake_class: number
  roc_auc: number
  total_vocabulary?: number
  structured_features?: string[]
  top_fraud_indicators?: Array<{ term: string; weight: number }>
  top_legitimate_indicators?: Array<{ term: string; weight: number }>
  status?: string
}

// ── Company Verification Types ──
export type CompanyVerification = {
  companyName: string
  website: string
  domainExists: boolean
  reachable: boolean
  sslValid: boolean
  domainAgeDays: number | null
  domainAgeLabel: string
  suspiciousPatterns: string[]
  riskLevel: 'low' | 'medium' | 'high'
  riskScore: number
  summary: string
}

// ── Domain & Email Intelligence Types ──
export type DomainIntel = {
  email: string
  domain: string
  isFreeProvider: boolean
  providerName: string
  hasMxRecords: boolean
  domainExists: boolean
  isLookalike: boolean
  lookalikeSuspect?: string
  domainAgeDays: number | null
  domainAgeLabel: string
  riskLevel: 'low' | 'medium' | 'high'
  riskScore: number
  flags: string[]
  summary: string
}

// ── Batch Scanner Types ──
export type BatchScanItem = {
  title?: string
  jobTitle?: string
  company?: string
  text?: string
  description?: string
  hasCompanyLogo?: number
  hasQuestions?: number
  telecommuting?: number
  salaryRangePresent?: number
}

export type BatchScanResult = {
  id?: number | string
  title: string
  company: string
  verdict: Verdict
  confidence: number
  red_flags?: string[]
  excerpt: string
}

export type BatchScanResponse = {
  totalScanned: number
  riskyCount: number
  cautionCount: number
  safeCount: number
  results: BatchScanResult[]
}

// ── Resume Suite & ATS Types (Enhancv-Style Intelligence) ──
export type ResumeAuditIssue = {
  id: string
  category: 'impact' | 'keywords' | 'readability' | 'formatting'
  type: 'critical' | 'warning' | 'good'
  title: string
  description: string
  suggestion?: string
  tokens?: string[]
  targetSection?: string
}

export type HighlightToken = {
  text: string
  type: 'matched' | 'metric' | 'weak_verb' | 'power_verb' | 'cliche'
  note: string
  replacement?: string
}

export type ResumeMatchResult = {
  isPremium?: boolean
  matchScore: number
  matchLevel: string
  jobTitle: string
  noBankSkillsInJd?: boolean
  aiDetectedJdKeywords?: string[]
  matchedSkills: string[]
  missingSkills: string[]
  recommendations: string[]
  lockedIssueCount?: number
  lockedMissingSkillCount?: number
  lockedRecommendationCount?: number
  lockedHighlightCount?: number
  stats: {
    totalJdSkillsRequired: number
    totalMatchedSkills: number
    wordCountResume: number
    wordCountJd: number
    yearsRequired?: number | null
    yearsFound?: number | null
    yearsMet?: boolean | null
  }
  subScores?: {
    keywords: number
    impact: number
    actionVerbs: number
    format: number
  }
  auditIssues?: ResumeAuditIssue[]
  highlightTokens?: HighlightToken[]
  impactScore?: number
  brevityScore?: number
  actionVerbsScore?: number
  formatScore?: number
  sectionGuidance?: {
    summary: string[]
    experience: string[]
    skills: string[]
    education: string[]
  }
  aiInsights?: {
    semanticMatches: string[]
    tailoredSummary: string
    topFixes: string[]
  } | null
}

export type ResumeBuilderData = {
  fullName: string
  email: string
  phone: string
  location: string
  website: string
  title: string
  summary: string
  experience: Array<{
    company: string
    location?: string
    role: string
    startDate?: string
    endDate?: string
    duration: string
    description: string
  }>
  education: Array<{
    institution: string
    degree: string
    year: string
  }>
  skills: string[]
  projects: Array<{
    name: string
    tech: string
    description: string
  }>
  achievements?: string[]
}

export type ChatMessage = {
  id: string
  sender: 'user' | 'assistant'
  text: string
  timestamp: string
}

export type TailorSection = 'summary' | 'experience' | 'projects' | 'skills'

export type TailorChangeItem = {
  id: string
  target: {
    section: TailorSection
    itemKey: string
    label: string
  }
  kind: 'grammar' | 'impact' | 'suggestion'
  before: string
  after: string
  reason: string
  warnings?: string[]
  status?: 'pending' | 'accepted' | 'rejected' | 'outdated'
}

export type KeywordLineOption = {
  id: string
  section: TailorSection
  line: string
  reason: string
}