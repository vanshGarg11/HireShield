const dns = require('dns').promises;
const { cleanString } = require('../utils/validate');
const {
  FREE_PROVIDERS,
  checkReachable,
  getDomainAge,
  getSuspiciousPatterns,
  detectLookalike
} = require('../utils/intel');

const verifyCompany = async (req, res) => {
  try {
    let { companyName = '', website = '' } = req.body || {};
    companyName = cleanString(companyName, 160);
    website = cleanString(website, 255);

    let raw = website || companyName;
    if (!raw) {
      return res.status(400).json({ error: 'Company name or website domain is required' });
    }

    let domain = raw.replace(/^https?:\/\//i, '').split('/')[0].split('?')[0].replace(/^www\./i, '').toLowerCase().trim();
    if (!domain.includes('.')) {
      domain = domain.replace(/[^a-z0-9]/g, '') + '.com';
    }

    // DNS lookup
    let domainExists = false;
    try {
      await dns.lookup(domain);
      domainExists = true;
    } catch {
      domainExists = false;
    }

    // Reachability + SSL check
    const reach = domainExists ? await checkReachable(domain) : { reachable: false, sslValid: false };

    // Domain age
    const ageData = await getDomainAge(domain, domainExists);

    // Suspicious pattern & lookalike analysis
    const suspiciousPatterns = getSuspiciousPatterns(companyName, domain);
    const lookalike = detectLookalike(domain);
    if (lookalike.isLookalike) {
      suspiciousPatterns.push(`Brand lookalike detected — potentially impersonating "${lookalike.suspect}"`);
    }

    // Dynamic risk scoring
    let riskScore = 0;
    if (!domainExists) riskScore += 40;
    if (!reach.reachable) riskScore += 30;
    if (!reach.sslValid && reach.reachable) riskScore += 15;
    if (lookalike.isLookalike) riskScore += 40;
    if (ageData.domainAgeDays !== null && ageData.domainAgeDays < 30) riskScore += 35;
    else if (ageData.domainAgeDays !== null && ageData.domainAgeDays < 180) riskScore += 20;
    riskScore += suspiciousPatterns.length * 15;
    riskScore = Math.min(riskScore, 100);

    const riskLevel = riskScore >= 60 ? 'high' : riskScore >= 30 ? 'medium' : 'low';

    let summary;
    if (riskLevel === 'high') {
      summary = `High risk: "${domain}" displays multiple red flags. Avoid sharing confidential identity or banking details.`;
    } else if (riskLevel === 'medium') {
      summary = `Medium risk: "${domain}" shows inconsistencies or is unreachable. Verify via official corporate LinkedIn or job board listings.`;
    } else if (ageData.domainAgeDays !== null) {
      summary = `Low risk: "${domain}" appears to be a legitimate established domain (${ageData.domainAgeLabel}).`;
    } else {
      summary = `Low risk: "${domain}" resolved cleanly (${ageData.domainAgeLabel}).`;
    }

    res.json({
      companyName: companyName || domain,
      website: domain,
      domainExists,
      reachable: reach.reachable,
      sslValid: reach.sslValid,
      domainAgeDays: ageData.domainAgeDays,
      domainAgeLabel: ageData.domainAgeLabel,
      suspiciousPatterns,
      riskLevel,
      riskScore,
      summary
    });
  } catch (err) {
    console.error('Company verify error:', err);
    res.status(500).json({ error: 'Company verification failed' });
  }
};

const analyzeDomain = async (req, res) => {
  try {
    const { email = '', domain: rawDomainInput = '' } = req.body || {};
    let input = cleanString(email || rawDomainInput, 255).toLowerCase();
    if (!input) {
      return res.status(400).json({ error: 'Valid email address or domain name is required' });
    }

    // Support both 'hr@google.com' and 'google.com' or 'https://google.com'
    let domain = '';
    let emailAddress = '';
    if (input.includes('@')) {
      emailAddress = input;
      domain = input.split('@')[1].replace(/^https?:\/\//i, '').split('/')[0].replace(/^www\./i, '');
    } else {
      domain = input.replace(/^https?:\/\//i, '').split('/')[0].split('?')[0].replace(/^www\./i, '');
      if (!domain.includes('.')) {
        domain = `${domain}.com`;
      }
      emailAddress = `recruiter@${domain}`;
    }

    const isFreeProvider = FREE_PROVIDERS.includes(domain);
    const providerName = isFreeProvider ? `Free Webmail (${domain})` : `Corporate Domain (${domain})`;

    // DNS + MX + SPF/DMARC records check
    let domainExists = false;
    let hasMxRecords = false;
    let hasSpf = false;
    let hasDmarc = false;
    try {
      await dns.lookup(domain);
      domainExists = true;
      const [mx, txtRecords, dmarcRecords] = await Promise.all([
        dns.resolveMx(domain).catch(() => []),
        dns.resolveTxt(domain).catch(() => []),
        dns.resolveTxt(`_dmarc.${domain}`).catch(() => [])
      ]);
      hasMxRecords = mx.length > 0;
      hasSpf = txtRecords.some((chunks) => chunks.join('').toLowerCase().includes('v=spf1'));
      hasDmarc = dmarcRecords.some((chunks) => chunks.join('').toLowerCase().includes('v=dmarc1'));
    } catch {
      domainExists = false;
    }

    // Lookalike brand spoofing & suspicious domain patterns
    const lookalike = detectLookalike(domain);
    const suspiciousPatterns = getSuspiciousPatterns('', domain);

    // Domain age
    const ageData = await getDomainAge(domain, domainExists);

    // Build risk flags
    const flags = [];
    if (isFreeProvider) flags.push(`Uses free email provider (${domain}) — highly suspicious for formal enterprise job offers`);
    if (!domainExists) flags.push('Domain has no active DNS registration');
    if (!hasMxRecords && domainExists) flags.push('Domain has no active MX records — unable to receive incoming mail');
    if (domainExists && hasMxRecords && !isFreeProvider && !hasSpf && !hasDmarc) {
      flags.push('Domain lacks SPF and DMARC email authentication records — higher spoofing risk');
    }
    if (lookalike.isLookalike) flags.push(`Brand lookalike detected — potentially impersonating "${lookalike.suspect}"`);
    for (const pat of suspiciousPatterns) {
      if (!flags.some(f => f.includes(lookalike.suspect || '___')) || !pat.includes('impersonates')) {
        flags.push(pat);
      }
    }
    if (ageData.domainAgeDays !== null && ageData.domainAgeDays < 90) flags.push(`Domain is freshly registered (${ageData.domainAgeLabel})`);

    // Risk scoring
    let riskScore = 0;
    if (isFreeProvider) riskScore += 35;
    if (!domainExists) riskScore += 40;
    if (!hasMxRecords && domainExists) riskScore += 25;
    if (domainExists && hasMxRecords && !isFreeProvider && !hasSpf && !hasDmarc) riskScore += 15;
    if (lookalike.isLookalike) riskScore += 40;
    riskScore += suspiciousPatterns.length * 15;
    if (ageData.domainAgeDays !== null && ageData.domainAgeDays < 90) riskScore += 20;
    riskScore = Math.min(riskScore, 100);

    const riskLevel = riskScore >= 55 ? 'high' : riskScore >= 25 ? 'medium' : 'low';

    let summary;
    if (riskLevel === 'high') {
      summary = `High risk: "${domain}" presents significant security anomalies. Legitimate organizations communicate via verified corporate domains.`;
    } else if (riskLevel === 'medium') {
      summary = `Medium risk: "${domain}" warrants caution. Verify recruiter identity through primary enterprise contacts.`;
    } else {
      summary = `Low risk: "${domain}" is hosted on an authenticated domain (${ageData.domainAgeLabel}) with active MX mail routing.`;
    }

    res.json({
      email: emailAddress,
      domain,
      isFreeProvider,
      providerName,
      hasMxRecords,
      domainExists,
      isLookalike: lookalike.isLookalike,
      lookalikeSuspect: lookalike.suspect,
      domainAgeDays: ageData.domainAgeDays,
      domainAgeLabel: ageData.domainAgeLabel,
      riskLevel,
      riskScore,
      flags,
      summary
    });
  } catch (err) {
    console.error('Domain analysis error:', err);
    res.status(500).json({ error: 'Domain analysis failed' });
  }
};

module.exports = {
  verifyCompany,
  analyzeDomain
};
