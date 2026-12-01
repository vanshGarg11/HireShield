const HIGH_RISK_PATTERNS = [
  {
    test: (text) => {
      const fresherExp = /\b(0\s*[-–to\s]*[12]?\s*(years?|yrs?)|freshers?|graduates?|entry\s*level|intern|internship|no\s+prior\s+experience)\b/i.test(text);
      const highLpa = /(?:₹|rs\.?|inr)?\s*(?:1[2-9]|[2-9][0-9])\s*(?:-|to)?\s*(?:[2-9][0-9])?\s*(?:lpa|lakhs?|lac|lacs)\b|ctc\s*(?:of|up\s*to|:)?\s*(?:₹|rs\.?|inr)?\s*(?:1[2-9]|[2-9][0-9])\s*lpa/i.test(text);
      return fresherExp && highLpa;
    },
    flag: 'Extreme salary anomaly: INR 12-25+ LPA advertised for 0-2 years fresher/intern role (recruitment bait pattern)'
  },
  {
    test: (text) => {
      const isTrading = /\b(trading|traders|impex|commodit(y|ies)|exports?|logistics|enterprises|transport)\b/i.test(text);
      const isHighTech = /\b(software\s+(development\s+)?engineer|sde|ai\s+engineer|machine\s+learning|full\s*stack\s+developer)\b/i.test(text);
      return isTrading && isHighTech;
    },
    flag: 'Industry mismatch: Non-tech commodity/trading business advertising high-paying software engineering positions'
  },
  {
    test: (text) => {
      const isNegated = /\b(no|not|neither|without|zero|free\s+of)\b[^\.\n]{0,80}\b(registration|training|equipment|processing|background check|application|onboarding)\s+(?:or\s+\w+\s+)?fee\b/i.test(text);
      if (isNegated) return false;
      return (
        /\b(pay|deposit|transfer|send|submit|mandatory|refundable)\s+(?:a\s+)?(?:\w+\s+){0,2}(registration|training|equipment|processing|background check|application|onboarding)\s+fee\b/i.test(text) ||
        /\b(registration|training|equipment|processing|background check|application|onboarding)\s+fee\s+(?:of\s+[\d\$₹]|is\s+mandatory|must\s+be\s+paid)\b/i.test(text)
      );
    },
    flag: 'Requires candidate to pay an upfront job-related fee'
  },
  {
    test: (text) => {
      const isNegated = /\b(no|not|neither|without|zero|free\s+of)\b[^\.\n]{0,80}\b(registration|training|equipment|processing|background check|application|onboarding)\s+(?:or\s+\w+\s+)?fee\b/i.test(text);
      const fresherExp = /\b(0\s*[-–to\s]*[12]?\s*(years?|yrs?)|freshers?|graduates?|entry\s*level|intern|internship|no\s+prior\s+experience)\b/i.test(text);
      const highLpa = /(?:₹|rs\.?|inr)?\s*(?:1[2-9]|[2-9][0-9])\s*(?:-|to)?\s*(?:[2-9][0-9])?\s*(?:lpa|lakhs?|lac|lacs)\b|ctc\s*(?:of|up\s*to|:)?\s*(?:₹|rs\.?|inr)?\s*(?:1[2-9]|[2-9][0-9])\s*lpa/i.test(text);
      return isNegated && (fresherExp && highLpa);
    },
    flag: "Contains unsolicited 'no fee' disclaimer (often used in early recruitment scams to gain trust before introducing fees)"
  },
  { pattern: /\b(wire transfer|western union|moneygram|zelle|cash app|venmo|paypal|crypto|bitcoin|usdt)\b/i, flag: 'Requests payment through informal or irreversible transfer channels' },
  { pattern: /\b(refundable|security)\s+(deposit|fee)\b/i, flag: 'Asks for a refundable/security payment before employment' },
  { pattern: /\b(cashier'?s?\s+check|check deposit|deposit (the )?check|mailed check|mobile deposit)\b/i, flag: 'Uses check deposit or equipment-purchase scam wording' },
  { pattern: /\b(gift cards?|itunes card|google play card|steam card)\b/i, flag: 'Mentions gift card payment or reimbursement' },
  { pattern: /\b(send|transfer|pay|deposit)\s+(money|funds|cash|payment)\b/i, flag: 'Instructs candidate to send, transfer, pay, or deposit funds' },
  { pattern: /\b(telegram|whatsapp|signal)\b/i, flag: 'Directs recruiter communication to private messaging apps' },
  { pattern: /\b(no interview|no interviews|instant hiring|hired immediately|guaranteed job)\b/i, flag: 'Promises hiring without a formal interview process' },
  { pattern: /\b(no experience required|no prior experience).{0,80}\b(\$|usd|daily|weekly|guaranteed|high income)\b/i, flag: 'Combines no-experience claims with unrealistic pay' },
  { pattern: /\b(earn|make)\s+\$?\d{3,5}\s*(daily|per day|weekly|per week)\b/i, flag: 'Advertises unrealistic immediate earnings' },
  { pattern: /\b(proprietary|special|starter)\s+(software|kit|license|data submission key)\b/i, flag: 'Requires purchase of proprietary tools before starting' },
  { pattern: /\b[A-Z0-9._%+-]+@(gmail|yahoo|hotmail|outlook|protonmail|icloud)\.com\b/i, flag: 'Recruiter uses a free public email provider for official hiring' }
];

const JOB_STRUCTURAL_PATTERNS = [
  /\b(responsibilit(y|ies)|duties|what you('ll| will) do|key tasks)\b/i,
  /\b(requirements?|qualifications?|candidate profile|who you are|eligibility|what we('re| are) looking for)\b/i,
  /\b(skills?|proficien(t|cy)|experience|knowledge of|familiar(ity)? with)\b/i,
  /\b(bachelor('s)?|master('s)?|degree|b\.?tech|b\.?e\.?|diploma|graduate|phd)\b/i,
  /\b(selection process|interview process|how to apply|apply online|screening|job description)\b/i,
  /\b(benefits|compensation|perks|ctc|salary|stipend|package)\b/i,
  /\b(role|position|job summary|about the (role|job|opportunity|company))\b/i
];

const isInformalOrNonJobText = (text) => {
  const input = String(text || '').trim();
  const words = input.split(/\s+/).filter(Boolean);
  if (words.length < 18 || input.length < 70) return true;
  const structureCount = JOB_STRUCTURAL_PATTERNS.reduce((acc, regex) => acc + (regex.test(input) ? 1 : 0), 0);
  if (structureCount === 0 && words.length < 65) return true;
  return false;
};

const METADATA_FLAGS = [
  { test: ({ hasCompanyLogo }) => Number(hasCompanyLogo) === 0, flag: 'Missing verified company logo' },
  { test: ({ hasQuestions }) => Number(hasQuestions) === 0, flag: 'No screening or interview questions' },
  { test: ({ telecommuting, salaryRangePresent }) => Number(telecommuting) === 1 && Number(salaryRangePresent) === 0, flag: 'Remote role with no disclosed compensation range' }
];

const unique = (items) => [...new Set(items.filter(Boolean))];
const getTextQuality = (text) => {
  const input = String(text || '');
  const body = input.replace(/^Job Document:[^\n]*(\n|\r\n)*/i, '').trim();
  const sample = body.slice(0, 12000);
  const chars = sample.length || 1;
  const replacementChars = (sample.match(/\uFFFD/g) || []).length;
  const letters = (sample.match(/[a-zA-Z]/g) || []).length;
  const pdfSyntaxTokens = (sample.match(/\b(obj|endobj|stream|endstream|xref|trailer|FlateDecode|XObject|FontDescriptor|MediaBox)\b/g) || []).length;
  const symbolRuns = (sample.match(/[^a-zA-Z0-9\s]{4,}/g) || []).length;

  return {
    letterRatio: letters / chars,
    replacementRatio: replacementChars / chars,
    pdfSyntaxTokens,
    symbolRuns
  };
};

const isUnreadableDocumentText = (text) => {
  const input = String(text || '');
  const quality = getTextQuality(input);
  const looksLikeDocumentUpload = /^Job Document:/i.test(input) || /\.pdf\b/i.test(input.slice(0, 250));

  return looksLikeDocumentUpload && (
    quality.replacementRatio > 0.015 ||
    quality.letterRatio < 0.35 ||
    quality.pdfSyntaxTokens >= 4 ||
    quality.symbolRuns >= 8
  );
};

const analyzeRiskText = (text, metadata = {}) => {
  const input = String(text || '');
  const highRiskFlags = HIGH_RISK_PATTERNS
    .filter(({ pattern, test }) => (typeof test === 'function' ? test(input) : pattern ? pattern.test(input) : false))
    .map(({ flag }) => flag);
  const metadataFlags = METADATA_FLAGS
    .filter(({ test }) => test(metadata))
    .map(({ flag }) => flag);

  return {
    highRiskFlags: unique(highRiskFlags),
    metadataFlags: unique(metadataFlags),
    redFlags: unique([...highRiskFlags, ...metadataFlags])
  };
};

const explainFlags = (flags) => flags.map((flag) => ({
  term: flag,
  weight: flag.startsWith('Missing') || flag.startsWith('No screening') || flag.startsWith('Remote role') ? 0.65 : 1.9
}));

const applyRiskOverlay = (prediction, text, metadata = {}) => {
  const risk = analyzeRiskText(text, metadata);
  const current = prediction || {};
  const redFlags = unique([...(current.red_flags || []), ...risk.redFlags]);
  const existingExplanation = Array.isArray(current.shap_explanation) ? current.shap_explanation : [];
  const existingTopSignals = Array.isArray(current.top_signals) ? current.top_signals : [];
  const highRiskCount = risk.highRiskFlags.length;
  let verdict = current.verdict || 'safe';
  let confidence = Number(current.confidence || 0);

  if (highRiskCount >= 2) {
    verdict = 'risky';
    confidence = Math.max(confidence, 90);
  } else if (highRiskCount === 1) {
    verdict = verdict === 'risky' ? 'risky' : 'caution';
    confidence = Math.max(confidence, verdict === 'risky' ? 85 : 72);
  } else if (verdict === 'safe' && risk.metadataFlags.length >= 2) {
    verdict = 'caution';
    confidence = Math.min(Math.max(confidence, 62), 78);
  }

  return {
    ...current,
    verdict,
    confidence: Number(confidence.toFixed(1)),
    red_flags: redFlags,
    shap_explanation: [...existingExplanation, ...explainFlags(risk.redFlags)],
    top_signals: [
      ...risk.redFlags.map((flag) => ({
        feature: flag,
        weight: flag.startsWith('Missing') || flag.startsWith('No screening') || flag.startsWith('Remote role') ? 0.65 : 1.9,
        type: 'metadata'
      })),
      ...existingTopSignals
    ].slice(0, 10)
  };
};

module.exports = {
  analyzeRiskText,
  applyRiskOverlay,
  isUnreadableDocumentText,
  isInformalOrNonJobText
};





