/**
 * Unified ATS & Resume Scoring Engine
 * Formula: Keywords 40% + Quantified Impact 25% + Action Verbs & Style 20% + Format 15%
 */

const SKILL_BANK = [
  'javascript', 'typescript', 'python', 'java', 'c++', 'c#', 'golang', 'rust', 'ruby', 'php', 'swift', 'kotlin',
  'react', 'react native', 'angular', 'vue', 'next.js', 'node.js', 'express', 'django', 'fastapi', 'flask', 'spring boot',
  'sql', 'postgresql', 'mysql', 'mongodb', 'redis', 'elasticsearch', 'graphql', 'rest api', 'rest apis', 'dynamodb',
  'docker', 'kubernetes', 'aws', 'azure', 'gcp', 'terraform', 'ci/cd', 'git', 'linux', 'microservices',
  'cloud apis', 'scalable cloud apis', 'web applications', 'distributed systems', 'system design', 'payment gateway',
  'machine learning', 'deep learning', 'nlp', 'data science', 'pandas', 'numpy', 'pytorch', 'tensorflow',
  'agile', 'scrum', 'jira', 'figma', 'ui/ux', 'unit testing', 'jest', 'cypress',
  'communication', 'leadership', 'project management', 'problem solving', 'collaboration'
];

const WEAK_VERBS = [
  'responsible for', 'worked on', 'helped with', 'helped', 'assisted in', 'assisted',
  'handled', 'duties included', 'tasked with', 'participated in', 'involved in', 'supported'
];

const POWER_VERBS = [
  'spearheaded', 'architected', 'engineered', 'orchestrated', 'pioneered',
  'streamlined', 'accelerated', 'implemented', 'transformed', 'delivered',
  'automated', 'maximized', 'optimized', 'scaled', 'established', 'formulated',
  'developed', 'designed', 'built', 'executed', 'mentored', 'negotiated', 'led', 'reduced'
];

const CLICHES = [
  'team player', 'hard worker', 'hardworking', 'hard-working', 'go-getter', 'detail-oriented',
  'detail oriented', 'think outside the box', 'self-starter', 'results-driven',
  'results driven', 'synergy', 'fast learner', 'dynamic professional', 'good communicator'
];

const PLACEHOLDER_REGEX = /\[(?:\s*(?:X+%?|N|Y|Z|\?+|metric|number|count|amount|\d+\s*%)\s*|your\s+[^\]]{1,30})\]/gi;

const findPlaceholders = (text) => {
  if (!text) return [];
  const matches = String(text).match(PLACEHOLDER_REGEX) || [];
  return Array.from(new Set(matches.map((m) => m.trim())));
};

const stripPlaceholders = (text) => String(text || '').replace(PLACEHOLDER_REGEX, ' ');

const prettyLabel = (term) =>
  term
    .split(' ')
    .map((w) => (w.toLowerCase() === 'apis' ? 'APIs' : w.toLowerCase() === 'api' ? 'API' : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');

const extractKeywords = (text) => {
  if (!text) return [];
  const normalized = text.toLowerCase();
  const found = [];

  for (const skill of SKILL_BANK) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(normalized)) {
      found.push(prettyLabel(skill));
    }
  }

  // Deduplicate overlapping phrases (e.g. if "Scalable Cloud APIs" is matched, don't also require "Cloud APIs" separately)
  const deduped = found.filter(
    (item) => !found.some((other) => other !== item && other.toLowerCase().includes(item.toLowerCase()))
  );

  return Array.from(new Set(deduped));
};

const extractYearsOfExperience = (text) => {
  if (!text) return null;
  const matches = [...text.matchAll(/\b(\d{1,2})\s*\+?\s*(?:years?|yrs?)(?:\s+of)?(?:\s+experience)?/gi)];
  if (matches.length === 0) return null;
  const nums = matches.map((m) => parseInt(m[1], 10)).filter((n) => !isNaN(n) && n <= 40);
  return nums.length > 0 ? Math.max(...nums) : null;
};

const computeUnifiedScore = ({ resumeText, jobText = '' }) => {
  const resume = String(resumeText || '');
  const jd = String(jobText || '');
  const resumeLower = resume.toLowerCase();

  const jdSkills = extractKeywords(jd);
  const requiredSkills = jdSkills.length > 0 ? jdSkills : extractKeywords(resume);

  const matchedSkills = [];
  const missingSkills = [];

  for (const skill of requiredSkills) {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(resumeLower)) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const yearsRequired = extractYearsOfExperience(jd);
  const yearsFound = extractYearsOfExperience(resume);
  const yearsMet = yearsRequired !== null ? (yearsFound !== null && yearsFound >= yearsRequired) : null;

  // 1. Keywords Score (40%)
  let keywordsScore = requiredSkills.length > 0
    ? Math.round((matchedSkills.length / requiredSkills.length) * 100)
    : 50;

  if (yearsRequired !== null && matchedSkills.length > 0) {
    if (yearsMet) {
      keywordsScore = Math.min(100, Math.round(keywordsScore * 0.9 + 10));
    } else {
      keywordsScore = Math.max(0, Math.round(keywordsScore * 0.85));
    }
  }

  // 2. Quantified Impact Score (25%) — detects %, ₹/$/Rs decimals & Lakhs/Crores, counts, and time saved
  // Exclude placeholders like [X%], [N], [metric] so unedited placeholders never inflate the score
  const resumeForMetrics = stripPlaceholders(resume);
  const metricRegex = /(?:[₹$€£]\s*\d+(?:,\d{3})*(?:\.\d+)?(?:\s*(?:lakhs?|lacs?|crores?|cr|[kKmMbB]))?|\b\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?[kKmMbB]\+?|\b\d+x\b|\b\d+(?:,\d{3})*\+?\s*(?:users|clients|customers|vendors|suppliers|orders|shipments|team\s+members|engineers|microservices|services|endpoints|projects|releases|payloads|requests|qps|latency|hours?|hrs?|days?|weeks?|months?|seconds?|secs?|ms|minutes?|mins?|lakhs?|lacs?|crores?)(?:\s+saved)?\b)/gi;
  const metricMatches = resumeForMetrics.match(metricRegex) || [];
  const foundMetrics = Array.from(new Set(metricMatches.map((m) => m.trim())));

  let impactScore = 15;
  if (foundMetrics.length === 1) impactScore = 52;
  else if (foundMetrics.length === 2) impactScore = 76;
  else if (foundMetrics.length === 3) impactScore = 90;
  else if (foundMetrics.length >= 4) impactScore = 100;

  // 3. Action Verbs & Style Score (20%)
  const foundWeakVerbs = WEAK_VERBS.filter((wv) =>
    new RegExp(`\\b${wv.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(resumeLower)
  );
  const foundPowerVerbs = POWER_VERBS.filter((pv) =>
    new RegExp(`\\b${pv}\\b`, 'i').test(resumeLower)
  );
  const foundCliches = CLICHES.filter((cl) =>
    new RegExp(`\\b${cl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(resumeLower)
  );
  const pronounHits = (resume.match(/\b(I|me|my|myself|we|our)\b/g) || []).length;

  let actionVerbsScore = 65 + Math.min(35, foundPowerVerbs.length * 7) - foundWeakVerbs.length * 14 - foundCliches.length * 10 - pronounHits * 4;
  actionVerbsScore = Math.max(10, Math.min(100, actionVerbsScore));

  // 4. Format & Completeness Score (15%)
  const wordCount = resume.trim().split(/\s+/).filter(Boolean).length;
  let lengthPoints = 10;
  if (wordCount >= 450 && wordCount <= 800) lengthPoints = 40;
  else if (wordCount >= 300 && wordCount < 450) lengthPoints = 28;
  else if (wordCount >= 150 && wordCount < 300) lengthPoints = 18;
  else if (wordCount > 800 && wordCount <= 1100) lengthPoints = 30;
  else if (wordCount > 1100) lengthPoints = 20;

  const hasEmail = /[\w.-]+@[\w.-]+\.\w+/.test(resume);
  const hasPhone = /[\d()\-+.\s]{8,}/.test(resume);
  const hasLink = /linkedin\.com|github\.com/i.test(resume);
  const contactPoints = (hasEmail ? 10 : 0) + (hasPhone ? 8 : 0) + (hasLink ? 7 : 0);

  const hasSummary = /summary|profile|about me|objective/i.test(resume);
  const hasExperience = /experience|employment|work history|professional history/i.test(resume);
  const hasSkillsSection = /skills|technical skills|technologies|proficiencies|competencies/i.test(resume);
  const hasEducation = /education|academic background|university|college|degree/i.test(resume);
  const sectionPoints =
    (hasSummary ? 8 : 0) + (hasExperience ? 10 : 0) + (hasSkillsSection ? 9 : 0) + (hasEducation ? 8 : 0);

  const formatScore = Math.min(100, lengthPoints + contactPoints + sectionPoints);

  // Unified Weighted Overall Score: 40% Keywords + 25% Impact + 20% Action Verbs + 15% Format
  const matchScore = Math.round(
    keywordsScore * 0.4 + impactScore * 0.25 + actionVerbsScore * 0.2 + formatScore * 0.15
  );

  let matchLevel = 'Low';
  if (matchScore >= 75) matchLevel = 'High';
  else if (matchScore >= 50) matchLevel = 'Medium';

  return {
    matchScore,
    matchLevel,
    subScores: {
      keywords: keywordsScore,
      impact: impactScore,
      actionVerbs: actionVerbsScore,
      format: formatScore
    },
    requiredSkills,
    matchedSkills,
    missingSkills,
    yearsRequired,
    yearsFound,
    yearsMet,
    foundWeakVerbs,
    foundPowerVerbs,
    foundCliches,
    foundMetrics,
    wordCount,
    hasEmail,
    hasPhone,
    hasLink,
    hasSummary,
    hasExperience,
    hasSkillsSection,
    hasEducation
  };
};

module.exports = {
  SKILL_BANK,
  WEAK_VERBS,
  POWER_VERBS,
  CLICHES,
  PLACEHOLDER_REGEX,
  findPlaceholders,
  stripPlaceholders,
  extractKeywords,
  extractYearsOfExperience,
  computeUnifiedScore
};
