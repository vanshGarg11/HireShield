import type { ResumeBuilderData } from '../types'

const SKILL_BANK = [
  'javascript', 'typescript', 'python', 'java', 'c++', 'c#', 'golang', 'rust', 'ruby', 'php', 'swift', 'kotlin',
  'react', 'react native', 'angular', 'vue', 'next.js', 'node.js', 'express', 'django', 'fastapi', 'flask', 'spring boot',
  'sql', 'postgresql', 'mysql', 'mongodb', 'redis', 'elasticsearch', 'graphql', 'rest api', 'rest apis', 'dynamodb',
  'docker', 'kubernetes', 'aws', 'azure', 'gcp', 'terraform', 'ci/cd', 'git', 'linux', 'microservices',
  'cloud apis', 'scalable cloud apis', 'web applications', 'distributed systems', 'system design', 'payment gateway',
  'machine learning', 'deep learning', 'nlp', 'data science', 'pandas', 'numpy', 'pytorch', 'tensorflow',
  'agile', 'scrum', 'jira', 'figma', 'ui/ux', 'unit testing', 'jest', 'cypress',
  'communication', 'leadership', 'project management', 'problem solving', 'collaboration'
]

const WEAK_VERBS = [
  'responsible for', 'worked on', 'helped with', 'helped', 'assisted in', 'assisted',
  'handled', 'duties included', 'tasked with', 'participated in', 'involved in', 'supported'
]

const POWER_VERBS = [
  'spearheaded', 'architected', 'engineered', 'orchestrated', 'pioneered',
  'streamlined', 'accelerated', 'implemented', 'transformed', 'delivered',
  'automated', 'maximized', 'optimized', 'scaled', 'established', 'formulated',
  'developed', 'designed', 'built', 'executed', 'mentored', 'negotiated', 'led', 'reduced'
]

const CLICHES = [
  'team player', 'hard worker', 'hardworking', 'hard-working', 'go-getter', 'detail-oriented',
  'detail oriented', 'think outside the box', 'self-starter', 'results-driven',
  'results driven', 'synergy', 'fast learner', 'dynamic professional', 'good communicator'
]

const PLACEHOLDER_REGEX = /\[(?:\s*(?:X+%?|N|Y|Z|\?+|metric|number|count|amount|\d+\s*%)\s*|your\s+[^\]]{1,30})\]/gi

export function findPlaceholders(text: string): string[] {
  if (!text) return []
  const matches = String(text).match(PLACEHOLDER_REGEX) || []
  return Array.from(new Set(matches.map((m) => m.trim())))
}

export function stripPlaceholders(text: string): string {
  return String(text || '').replace(PLACEHOLDER_REGEX, ' ')
}

export interface UnifiedScoreBreakdown {
  overall: number
  keywords: number
  impact: number
  actionVerbs: number
  format: number
  wordCount: number
  weakVerbsFound: string[]
  clichesFound: string[]
  metricsFound: string[]
  tips: string[]
}

export function builderDataToText(data: ResumeBuilderData): string {
  const parts: string[] = []
  if (data.fullName) parts.push(data.fullName)
  if (data.title || data.location) parts.push([data.title, data.location].filter(Boolean).join(' | '))
  if (data.email || data.phone || data.website) {
    parts.push([data.email, data.phone, data.website].filter(Boolean).join(' | '))
  }
  if (data.summary) {
    parts.push('PROFESSIONAL SUMMARY')
    parts.push(data.summary)
  }
  if (data.skills.length > 0) {
    parts.push('TECHNICAL SKILLS')
    parts.push(data.skills.join(', '))
  }
  if (data.experience.length > 0) {
    parts.push('EXPERIENCE')
    for (const exp of data.experience) {
      const dates = exp.startDate || exp.endDate
        ? `${exp.startDate || ''} - ${exp.endDate || ''}`.trim()
        : exp.duration
      const header = [exp.role, exp.company].filter(Boolean).join(' | ')
      if (header || dates) parts.push(`${header}${dates ? ` (${dates})` : ''}`)
      if (exp.description) parts.push(exp.description)
    }
  }
  if (data.education.length > 0) {
    parts.push('EDUCATION')
    for (const edu of data.education) {
      const line = [edu.degree, edu.institution].filter(Boolean).join(' | ')
      if (line || edu.year) parts.push(`${line}${edu.year ? ` (${edu.year})` : ''}`)
    }
  }
  if (Array.isArray(data.achievements) && data.achievements.some((a) => a && a.trim())) {
    parts.push('ACHIEVEMENTS')
    for (const ach of data.achievements) {
      if (ach && ach.trim()) parts.push(`• ${ach.trim()}`)
    }
  }
  return parts.join('\n')
}

export function computeUnifiedResumeScore(resumeText: string, jobText = ''): UnifiedScoreBreakdown {
  const resume = String(resumeText || '')
  const jd = String(jobText || '')
  const resumeLower = resume.toLowerCase()
  const jdLower = jd.toLowerCase()

  const extractKw = (txt: string) => {
    const found: string[] = []
    for (const skill of SKILL_BANK) {
      const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(txt)) {
        found.push(skill)
      }
    }
    return found.filter(
      (item) => !found.some((other) => other !== item && other.includes(item))
    )
  }

  const jdSkills = jd ? extractKw(jdLower) : []
  const requiredSkills = jdSkills.length > 0 ? jdSkills : extractKw(resumeLower)
  const matchedCount = requiredSkills.filter((skill) => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`\\b${escaped}\\b`, 'i').test(resumeLower)
  }).length

  let keywords = requiredSkills.length > 0
    ? Math.round((matchedCount / requiredSkills.length) * 100)
    : 50

  // Years of experience check
  const jdYearsMatch = [...jd.matchAll(/\b(\d{1,2})\s*\+?\s*(?:years?|yrs?)/gi)].map(m => parseInt(m[1], 10))
  const resYearsMatch = [...resume.matchAll(/\b(\d{1,2})\s*\+?\s*(?:years?|yrs?)/gi)].map(m => parseInt(m[1], 10))
  if (jdYearsMatch.length > 0 && matchedCount > 0) {
    const reqY = Math.max(...jdYearsMatch)
    const foundY = resYearsMatch.length > 0 ? Math.max(...resYearsMatch) : 0
    keywords = foundY >= reqY ? Math.min(100, Math.round(keywords * 0.9 + 10)) : Math.max(0, Math.round(keywords * 0.85))
  }

  const resumeForMetrics = stripPlaceholders(resume)
  const metricRegex = /(?:[₹$€£]\s*\d+(?:,\d{3})*(?:\.\d+)?(?:\s*(?:lakhs?|lacs?|crores?|cr|[kKmMbB]))?|\b\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?[kKmMbB]\+?|\b\d+x\b|\b\d+(?:,\d{3})*\+?\s*(?:users|clients|customers|vendors|suppliers|orders|shipments|team\s+members|engineers|microservices|services|endpoints|projects|releases|payloads|requests|qps|latency|hours?|hrs?|days?|weeks?|months?|seconds?|secs?|ms|minutes?|mins?|lakhs?|lacs?|crores?)(?:\s+saved)?\b)/gi
  const metricsFound = Array.from(new Set((resumeForMetrics.match(metricRegex) || []).map(m => m.trim())))

  let impact = 15
  if (metricsFound.length === 1) impact = 52
  else if (metricsFound.length === 2) impact = 76
  else if (metricsFound.length === 3) impact = 90
  else if (metricsFound.length >= 4) impact = 100

  const weakVerbsFound = WEAK_VERBS.filter(wv => new RegExp(`\\b${wv.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(resumeLower))
  const powerVerbsFound = POWER_VERBS.filter(pv => new RegExp(`\\b${pv}\\b`, 'i').test(resumeLower))
  const clichesFound = CLICHES.filter(cl => new RegExp(`\\b${cl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(resumeLower))
  const pronounHits = (resume.match(/\b(I|me|my|myself|we|our)\b/g) || []).length

  const actionVerbs = Math.max(
    10,
    Math.min(100, 65 + Math.min(35, powerVerbsFound.length * 7) - weakVerbsFound.length * 14 - clichesFound.length * 10 - pronounHits * 4)
  )

  const wordCount = resume.trim().split(/\s+/).filter(Boolean).length
  let lengthPoints = 10
  if (wordCount >= 450 && wordCount <= 800) lengthPoints = 40
  else if (wordCount >= 300 && wordCount < 450) lengthPoints = 28
  else if (wordCount >= 150 && wordCount < 300) lengthPoints = 18
  else if (wordCount > 800 && wordCount <= 1100) lengthPoints = 30
  else if (wordCount > 1100) lengthPoints = 20

  const hasEmail = /[\w.-]+@[\w.-]+\.\w+/.test(resume)
  const hasPhone = /[\d()\-+.\s]{8,}/.test(resume)
  const hasLink = /linkedin\.com|github\.com/i.test(resume)
  const contactPoints = (hasEmail ? 10 : 0) + (hasPhone ? 8 : 0) + (hasLink ? 7 : 0)

  const hasSummary = /summary|profile|about me|objective/i.test(resume)
  const hasExperience = /experience|employment|work history|professional history/i.test(resume)
  const hasSkillsSection = /skills|technical skills|technologies|proficiencies|competencies/i.test(resume)
  const hasEducation = /education|academic background|university|college|degree/i.test(resume)
  const sectionPoints = (hasSummary ? 8 : 0) + (hasExperience ? 10 : 0) + (hasSkillsSection ? 9 : 0) + (hasEducation ? 8 : 0)

  const format = Math.min(100, lengthPoints + contactPoints + sectionPoints)
  const overall = Math.round(keywords * 0.4 + impact * 0.25 + actionVerbs * 0.2 + format * 0.15)

  const tips: string[] = []
  if (metricsFound.length < 2) tips.push('Add measurable numbers (%, $, latency, users) to at least 2 experience bullets.')
  if (weakVerbsFound.length > 0) tips.push(`Replace ${weakVerbsFound.length} passive phrase(s) (${weakVerbsFound.slice(0, 2).join(', ')}) with strong action verbs.`)
  if (clichesFound.length > 0) tips.push(`Remove buzzword(s) like "${clichesFound[0]}" and prove impact with concrete results.`)
  if (wordCount < 450) tips.push(`Current length is ${wordCount} words; aim for 450–800 words for optimal ATS depth.`)
  if (tips.length === 0) tips.push('Strong alignment across keywords, quantified impact, action verbs, and format.')

  return {
    overall,
    keywords,
    impact,
    actionVerbs,
    format,
    wordCount,
    weakVerbsFound,
    clichesFound,
    metricsFound,
    tips
  }
}
