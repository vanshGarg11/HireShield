/**
 * Smart Resume Text Parser
 * Converts raw or extracted PDF/text resume content into a structured document model.
 */

export interface ParsedContactInfo {
  name: string
  title: string
  email: string
  phone: string
  location?: string
  links: string[]
}

export interface ParsedExperienceItem {
  title: string
  subtitle: string
  company: string
  location: string
  startDate: string
  endDate: string
  date: string
  bullets: string[]
}

export interface ParsedSkillsCategory {
  category: string
  skills: string[]
}

export interface ParsedEducationItem {
  degree: string
  institution: string
  year: string
  details: string
}

export interface ParsedResumeDocument {
  contact: ParsedContactInfo
  summary: string
  skillsCategories: ParsedSkillsCategory[]
  allSkills: string[]
  experience: ParsedExperienceItem[]
  education: ParsedEducationItem[]
  rawSections: Array<{ title: string; content: string[] }>
}

const DATE_RANGE_REGEX =
  /\(?\s*((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{1,2}\/\d{4}|(?:19|20)\d{2})\s*(?:[-–—]|to)\s*((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{1,2}\/\d{4}|(?:19|20)\d{2}|Present|Current|Now)\s*\)?/i

const SINGLE_YEAR_REGEX = /\(?\s*((?:19|20)\d{2})\s*\)?/

const SECTION_KEYWORDS = [
  'PROFESSIONAL SUMMARY', 'CAREER SUMMARY', 'EXECUTIVE SUMMARY', 'SUMMARY', 'PROFILE', 'PROFESSIONAL PROFILE', 'ABOUT ME', 'OBJECTIVE', 'CAREER OBJECTIVE',
  'CORE SKILLS', 'TECHNICAL SKILLS', 'KEY SKILLS', 'SKILLS & COMPETENCIES', 'TECHNICAL SKILLS & COMPETENCIES', 'CORE COMPETENCIES', 'AREAS OF EXPERTISE', 'TECHNOLOGY STACK', 'SKILLS',
  'WORK EXPERIENCE', 'PROFESSIONAL EXPERIENCE', 'EMPLOYMENT HISTORY', 'WORK HISTORY', 'CAREER HISTORY', 'EXPERIENCE',
  'KEY PROJECTS', 'PROJECTS',
  'ACADEMIC QUALIFICATIONS', 'ACADEMIC BACKGROUND', 'EDUCATION',
  'CERTIFICATIONS', 'LICENSES & CERTIFICATIONS', 'ACHIEVEMENTS', 'AWARDS'
]

function detectSectionHeader(line: string): string | null {
  const trimmed = line.trim().replace(/[:\-–—]+$/, '').trim()
  if (!trimmed || trimmed.length > 55) return null
  const upper = trimmed.toUpperCase().replace(/[^A-Z&\s]/g, ' ').replace(/\s+/g, ' ').trim()
  for (const kw of SECTION_KEYWORDS) {
    if (upper === kw || upper === kw + 'S') return kw
  }
  return null
}

function splitCompanyAndLocation(raw: string): { company: string; location: string } {
  const text = raw.trim()
  // e.g. "NexGen Retail Corp. – Gurugram, Haryana" or "Acme Inc. - Austin, TX"
  const dashSplit = text.split(/\s+[–—-]\s+/)
  if (dashSplit.length >= 2) {
    return {
      company: dashSplit[0].trim(),
      location: dashSplit.slice(1).join(' - ').trim()
    }
  }
  return { company: text, location: '' }
}

function parseExperienceHeader(line: string): {
  title: string
  company: string
  location: string
  startDate: string
  endDate: string
  date: string
} {
  let working = line.trim()
  let startDate = ''
  let endDate = ''
  let date = ''

  const dateMatch = working.match(DATE_RANGE_REGEX)
  if (dateMatch) {
    startDate = dateMatch[1].trim()
    endDate = dateMatch[2].trim()
    date = `${startDate} - ${endDate}`
    working = working.replace(dateMatch[0], '').replace(/[|,\-–—]\s*$/, '').trim()
  }

  let title = ''
  let company = ''
  let location = ''

  if (working.includes('|')) {
    const parts = working.split('|').map(p => p.trim()).filter(Boolean)
    title = parts[0] || ''
    if (parts[1]) {
      const split = splitCompanyAndLocation(parts[1])
      company = split.company
      location = split.location
    }
    if (parts[2] && !location) {
      location = parts[2]
    }
  } else if (/\s+at\s+/i.test(working)) {
    const parts = working.split(/\s+at\s+/i).map(p => p.trim()).filter(Boolean)
    title = parts[0] || ''
    if (parts[1]) {
      const split = splitCompanyAndLocation(parts[1])
      company = split.company
      location = split.location
    }
  } else {
    title = working
  }

  return { title, company, location, startDate, endDate, date }
}

function parseEducationLine(line: string): ParsedEducationItem {
  let working = line.trim()
  let year = ''

  const rangeMatch = working.match(DATE_RANGE_REGEX)
  if (rangeMatch) {
    year = `${rangeMatch[1].trim()} - ${rangeMatch[2].trim()}`
    working = working.replace(rangeMatch[0], '').trim()
  } else {
    const gradMatch = working.match(/(?:Graduated\s*:?\s*)?((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(?:19|20)\d{2}|(?:19|20)\d{2})/i)
    if (gradMatch) {
      year = gradMatch[1].trim()
      working = working.replace(gradMatch[0], '').trim()
    } else {
      const yearMatch = working.match(SINGLE_YEAR_REGEX)
      if (yearMatch) {
        year = yearMatch[1].trim()
        working = working.replace(yearMatch[0], '').trim()
      }
    }
  }

  working = working.replace(/\(\s*\)/g, '').replace(/\|?\s*Graduated\s*:?\s*$/i, '').replace(/[|,\-–—]\s*$/, '').trim()

  let degree = ''
  let institution = ''

  if (working.includes('|')) {
    const parts = working.split('|').map(p => p.trim()).filter(Boolean)
    degree = parts[0] || ''
    institution = parts[1] || ''
  } else if (/\s+[–—-]\s+/.test(working) && !/university|institute|college|school/i.test(working.split(/\s+[–—-]\s+/)[0])) {
    const parts = working.split(/\s+[–—-]\s+/).map(p => p.trim()).filter(Boolean)
    degree = parts[0] || ''
    institution = parts.slice(1).join(' – ')
  } else if (/university|institute|college|school|iit|nit|vit|bits/i.test(working)) {
    institution = working
  } else {
    degree = working
  }

  return { degree, institution, year, details: '' }
}

export const parseResumeDocument = (rawText: string): ParsedResumeDocument => {
  if (!rawText || !rawText.trim()) {
    return {
      contact: { name: 'Candidate Resume', title: '', email: '', phone: '', links: [] },
      summary: '',
      skillsCategories: [],
      allSkills: [],
      experience: [],
      education: [],
      rawSections: []
    }
  }

  // Normalize line breaks and bullets
  let normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(/[•●▪■]/g, '\n• ')
    .replace(/\s{3,}/g, '  ')

  // Split lines where a known uppercase section heading is glued to preceding text
  for (const kw of SECTION_KEYWORDS) {
    const rx = new RegExp(`([^\\n])\\s+(${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\s*(?=\\n|$|:)`, 'g')
    normalized = normalized.replace(rx, '$1\n$2')
  }

  const lines = normalized.split('\n').map(l => l.trim()).filter(Boolean)

  // 1. Extract Contact Info from lines before the first section header
  let firstSectionIdx = lines.findIndex(l => detectSectionHeader(l) !== null)
  if (firstSectionIdx === -1) firstSectionIdx = Math.min(lines.length, 6)
  const headerLines = lines.slice(0, Math.max(firstSectionIdx, 1))
  const headerText = headerLines.join(' | ')

  const emailMatch = headerText.match(/[\w.-]+@[\w.-]+\.[a-zA-Z]{2,}/)
  const email = emailMatch ? emailMatch[0] : ''

  // Support Indian (+91-98765-43210, +91 9876543210) and international formats
  const phoneMatch = headerText.match(/(?:\+\d{1,3}[-.\s]?)?(?:\(\d{2,5}\)|\d{2,5})[-.\s]?\d{3,5}(?:[-.\s]?\d{3,5})?/)
  const phone = phoneMatch && phoneMatch[0].replace(/\D/g, '').length >= 10 ? phoneMatch[0].trim() : ''

  const links: string[] = []
  const liMatch = headerText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w.-]+/i) || headerText.match(/linkedin\.com\S*/i)
  if (liMatch) links.push(liMatch[0].replace(/[|,]/g, ''))
  const ghMatch = headerText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[\w.-]+/i) || headerText.match(/github\.com\S*/i)
  if (ghMatch) links.push(ghMatch[0].replace(/[|,]/g, ''))

  let name = 'Candidate Resume'
  let title = ''

  if (headerLines.length > 0) {
    const firstLine = headerLines[0]
      .replace(/[\w.-]+@[\w.-]+\.[a-zA-Z]{2,}/, '')
      .replace(/\|.*/, '')
      .trim()

    const words = firstLine.split(/\s+/).filter(Boolean)
    if (words.length >= 2 && words.length <= 4 && !detectSectionHeader(firstLine)) {
      name = words.join(' ')
    } else if (words.length > 4) {
      name = words.slice(0, 2).join(' ')
      title = words.slice(2).join(' ')
    }
  }

  // Only treat line 1 as title if it's NOT a contact/location/phone/email line
  if (!title && headerLines.length > 1) {
    const secondLine = headerLines[1]
    const looksLikeContact =
      secondLine.includes('@') ||
      /\d{5,}/.test(secondLine) ||
      /linkedin\.com|github\.com/i.test(secondLine) ||
      /\b(India|Uttar Pradesh|Haryana|Karnataka|Maharashtra|Delhi|TX|CA|NY|USA|UK)\b/i.test(secondLine)

    if (!looksLikeContact && !detectSectionHeader(secondLine)) {
      const rolePart = secondLine.includes('|') ? secondLine.split('|')[0].trim() : secondLine.trim()
      if (rolePart.length > 1 && rolePart.length < 60) {
        title = rolePart
      }
    }
  }

  // Extract location cleanly from contact lines (excluding line 0 if it's just the name)
  let location = ''
  const contactSearchLines = headerLines.filter((l, idx) => !(idx === 0 && !l.includes('|') && !l.includes(',')))
  for (const cLine of contactSearchLines) {
    const segments = cLine.split('|').map(s => s.trim())
    for (const seg of segments) {
      if (seg.includes('@') || /linkedin|github/i.test(seg) || /\d{5,}/.test(seg)) continue
      const locMatch = seg.match(/\b([A-Z][a-zA-Z\s]{1,25},\s*(?:[A-Z]{2}|India|UK|USA|Canada|Germany|Uttar Pradesh|Haryana|Karnataka|Maharashtra|Delhi|New Delhi|Tamil Nadu|Telangana))\b/i)
      if (locMatch) {
        location = locMatch[1].trim()
        break
      }
      if (/^(San Francisco|New York|Austin|Bengaluru|Bangalore|Mumbai|Hyderabad|Pune|Noida|Gurugram|Ghaziabad|London|Berlin|Remote)$/i.test(seg)) {
        location = seg
        break
      }
    }
    if (location) break
  }

  // 2. Segment by Sections
  const sectionBlocks: Array<{ title: string; lines: string[] }> = []
  let currentSectionTitle = 'HEADER'
  let currentLines: string[] = []

  for (const line of lines) {
    const detectedHeader = detectSectionHeader(line)
    if (detectedHeader) {
      if (currentLines.length > 0) {
        sectionBlocks.push({ title: currentSectionTitle, lines: currentLines })
      }
      currentSectionTitle = detectedHeader
      currentLines = []
    } else {
      currentLines.push(line)
    }
  }
  if (currentLines.length > 0) {
    sectionBlocks.push({ title: currentSectionTitle, lines: currentLines })
  }

  // 3. Process Section Blocks
  let summary = ''
  const skillsCategories: ParsedSkillsCategory[] = []
  const allSkills: string[] = []
  const experience: ParsedExperienceItem[] = []
  const education: ParsedEducationItem[] = []
  const rawSections: Array<{ title: string; content: string[] }> = []

  for (const block of sectionBlocks) {
    const t = block.title.toUpperCase()

    if (t.includes('SUMMARY') || t.includes('OBJECTIVE') || t.includes('ABOUT') || t === 'PROFILE' || t === 'PROFESSIONAL PROFILE') {
      summary = block.lines.join(' ')
    } else if (t.includes('SKILL') || t.includes('COMPETENC') || t.includes('EXPERTISE') || t.includes('STACK')) {
      for (const skillLine of block.lines) {
        const cleanLine = skillLine.replace(/^[•\-*]\s*/, '').trim()
        const colonIdx = cleanLine.indexOf(':')
        if (colonIdx > 0 && colonIdx < 36) {
          const catName = cleanLine.slice(0, colonIdx).trim()
          const rawItems = cleanLine
            .slice(colonIdx + 1)
            .split(/[,|•;]/)
            .map(s => s.trim())
            .filter(s => s.length > 0)
          if (rawItems.length > 0) {
            skillsCategories.push({ category: catName, skills: rawItems })
            allSkills.push(...rawItems)
          }
        } else {
          const rawItems = cleanLine
            .split(/[,|•;]/)
            .map(s => s.trim())
            .filter(s => s.length > 0)
          if (rawItems.length > 0) {
            const existing = skillsCategories.find(c => c.category === 'Core Skills')
            if (existing) {
              existing.skills.push(...rawItems)
            } else {
              skillsCategories.push({ category: 'Core Skills', skills: rawItems })
            }
            allSkills.push(...rawItems)
          }
        }
      }
    } else if (t.includes('EXPERIENCE') || t.includes('EMPLOYMENT') || t.includes('WORK HISTORY') || t.includes('CAREER HISTORY')) {
      let currentItem: ParsedExperienceItem | null = null

      const flushItem = () => {
        if (currentItem && (currentItem.title || currentItem.company || currentItem.bullets.length > 0)) {
          experience.push(currentItem)
        }
        currentItem = null
      }

      for (const line of block.lines) {
        const isBullet = line.startsWith('•') || line.startsWith('-') || line.startsWith('*')
        if (isBullet) {
          if (!currentItem) {
            currentItem = { title: '', subtitle: '', company: '', location: '', startDate: '', endDate: '', date: '', bullets: [] }
          }
          currentItem.bullets.push(line.replace(/^[•\-*]\s*/, '').trim())
          continue
        }

        // Date-only line (e.g. "June 2022 – Present") belongs to the current role if it has no date yet and no bullets yet
        const dateOnlyMatch = line.match(DATE_RANGE_REGEX)
        const remainderAfterDate = dateOnlyMatch ? line.replace(dateOnlyMatch[0], '').replace(/[|,\-–—]/g, '').trim() : line
        if (dateOnlyMatch && remainderAfterDate.length === 0 && currentItem && !currentItem.date && currentItem.bullets.length === 0) {
          currentItem.startDate = dateOnlyMatch[1].trim()
          currentItem.endDate = dateOnlyMatch[2].trim()
          currentItem.date = `${currentItem.startDate} - ${currentItem.endDate}`
          continue
        }

        // If current role already has bullets (or already has a full header+date), a non-bullet header line starts a NEW role
        if (currentItem && (currentItem.bullets.length > 0 || (currentItem.title && currentItem.company && currentItem.date))) {
          flushItem()
        }

        if (!currentItem) {
          const parsed = parseExperienceHeader(line)
          currentItem = {
            title: parsed.title,
            subtitle: parsed.company,
            company: parsed.company,
            location: parsed.location,
            startDate: parsed.startDate,
            endDate: parsed.endDate,
            date: parsed.date,
            bullets: []
          }
        } else if (!currentItem.company) {
          // Second header line of the same role: e.g. "NexGen Retail Corp. – Gurugram, Haryana"
          const parsed = parseExperienceHeader(line)
          if (parsed.date && !currentItem.date) {
            currentItem.startDate = parsed.startDate
            currentItem.endDate = parsed.endDate
            currentItem.date = parsed.date
          }
          const compSplit = splitCompanyAndLocation(parsed.company || parsed.title)
          currentItem.company = compSplit.company
          currentItem.location = parsed.location || compSplit.location
          currentItem.subtitle = currentItem.company
        } else if (!currentItem.date && DATE_RANGE_REGEX.test(line)) {
          const m = line.match(DATE_RANGE_REGEX)!
          currentItem.startDate = m[1].trim()
          currentItem.endDate = m[2].trim()
          currentItem.date = `${currentItem.startDate} - ${currentItem.endDate}`
        } else {
          currentItem.bullets.push(line)
        }
      }

      flushItem()
    } else if (t.includes('EDUCATION') || t.includes('ACADEMIC')) {
      for (const eduLine of block.lines) {
        if (eduLine.startsWith('•') || eduLine.startsWith('-') || eduLine.startsWith('*')) {
          if (education.length > 0) {
            const last = education[education.length - 1]
            const clean = eduLine.replace(/^[•\-*]\s*/, '').trim()
            last.details = last.details ? `${last.details} • ${clean}` : clean
          }
          continue
        }
        const parsed = parseEducationLine(eduLine)
        if (education.length > 0 && !education[education.length - 1].institution && parsed.institution) {
          const last = education[education.length - 1]
          last.institution = parsed.institution
          if (parsed.year && !last.year) last.year = parsed.year
        } else if (education.length > 0 && !education[education.length - 1].year && parsed.year && !parsed.degree && !parsed.institution) {
          education[education.length - 1].year = parsed.year
        } else {
          education.push(parsed)
        }
      }
    } else if (t !== 'HEADER') {
      rawSections.push({ title: block.title, content: block.lines })
    }
  }

  const dedupedSkills = Array.from(new Set(allSkills))

  return {
    contact: { name, title, email, phone, location, links },
    summary,
    skillsCategories,
    allSkills: dedupedSkills,
    experience,
    education,
    rawSections
  }
}
