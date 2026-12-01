export type ResumeTier = 'free' | 'pro_formats' | 'pro_enhance'

export type TemplateId =
  | 'clean_ats'
  | 'modern'
  | 'navy_sidebar'
  | 'bold_header'
  | 'timeline'
  | 'modern_cards'
  | 'executive_serif'
  | 'tech_compact'
  | 'creative_split'

export type PaperSize = 'A4' | 'Letter'

export interface AccentColorOption {
  id: string
  name: string
  hex: string
}

export const ACCENT_COLORS: AccentColorOption[] = [
  { id: 'navy', name: 'Navy', hex: '#1e3a5f' },
  { id: 'cobalt', name: 'Cobalt', hex: '#2563eb' },
  { id: 'emerald', name: 'Emerald', hex: '#059669' },
  { id: 'gold', name: 'Executive Gold', hex: '#b45309' },
  { id: 'burgundy', name: 'Burgundy', hex: '#9f1239' }
]

export interface TemplateMeta {
  id: TemplateId
  name: string
  tagline: string
  tier: 'free' | 'premium'
  atsSafe: boolean
  layout: 'single' | 'sidebar' | 'banner' | 'timeline' | 'cards' | 'split'
}

export const RESUME_TEMPLATES: TemplateMeta[] = [
  { id: 'clean_ats', name: 'Clean ATS', tagline: 'Refined Single Column', tier: 'free', atsSafe: true, layout: 'single' },
  { id: 'modern', name: 'Modern', tagline: 'Clean Sans Hierarchy', tier: 'free', atsSafe: true, layout: 'single' },
  { id: 'navy_sidebar', name: 'Navy Sidebar', tagline: 'Colored Left Column', tier: 'premium', atsSafe: false, layout: 'sidebar' },
  { id: 'bold_header', name: 'Bold Header', tagline: 'Full-Width Color Banner', tier: 'premium', atsSafe: true, layout: 'banner' },
  { id: 'timeline', name: 'Timeline', tagline: 'Vertical Track & Dots', tier: 'premium', atsSafe: false, layout: 'timeline' },
  { id: 'modern_cards', name: 'Modern Cards', tagline: 'Soft Tinted Blocks', tier: 'premium', atsSafe: false, layout: 'cards' },
  { id: 'executive_serif', name: 'Executive Serif', tagline: 'Elegant Gold Accent', tier: 'premium', atsSafe: true, layout: 'single' },
  { id: 'tech_compact', name: 'Tech Compact', tagline: 'Dense Engineering 1-Page', tier: 'premium', atsSafe: true, layout: 'single' },
  { id: 'creative_split', name: 'Creative Split', tagline: 'Asymmetric + Monogram', tier: 'premium', atsSafe: false, layout: 'split' }
]

const WEAK_STARTERS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /\bworked on\b/gi, replacement: 'Engineered' },
  { pattern: /\bresponsible for\b/gi, replacement: 'Spearheaded' },
  { pattern: /\bhelped (with|to)?\b/gi, replacement: 'Accelerated' },
  { pattern: /\bassisted (in|with)?\b/gi, replacement: 'Collaborated to deliver' },
  { pattern: /\bhandled\b/gi, replacement: 'Orchestrated' },
  { pattern: /\bmanaged\b/gi, replacement: 'Directed' },
  { pattern: /\bmade\b/gi, replacement: 'Architected' },
  { pattern: /\bdid\b/gi, replacement: 'Executed' }
]

export function enhanceExperienceBullet(raw: string, targetRole?: string): string {
  let text = (raw || '').trim()
  if (!text) return text

  text = text.replace(/\b(I|My|We)\s+/gi, '')

  for (const { pattern, replacement } of WEAK_STARTERS) {
    text = text.replace(pattern, replacement)
  }

  text = text.charAt(0).toUpperCase() + text.slice(1)

  const hasMetric = /\b(\d+%|\$\d+|\d+[kKmM]\+?|\d+x)\b/.test(text)
  if (!hasMetric) {
    const roleHint = targetRole ? ` for ${targetRole} workflows` : ''
    text = text.replace(/\.$/, '') + `, improving delivery efficiency by 25%${roleHint}.`
  } else if (!text.endsWith('.')) {
    text += '.'
  }

  return text
}
