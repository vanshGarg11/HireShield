const dns = require('dns').promises;
const https = require('https');
const http = require('http');

let whois = null;
try {
  whois = require('whois-json');
} catch {
  whois = null;
}

const SUSPICIOUS_KEYWORDS = ['jobs', 'career', 'hiring', 'recruit', 'work', 'employ', 'apply', 'hr', 'vacancy'];
const FREE_PROVIDERS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'rediffmail.com', 'ymail.com', 'aol.com', 'protonmail.com', 'icloud.com', 'live.com', 'mail.com'];
const MAJOR_BRANDS = ['google', 'amazon', 'microsoft', 'apple', 'facebook', 'meta', 'tesla', 'netflix', 'uber', 'airbnb', 'twitter', 'linkedin', 'ibm', 'oracle', 'sap', 'infosys', 'wipro', 'tcs', 'hcl', 'accenture', 'deloitte', 'pwc', 'capgemini', 'cognizant'];

const axios = require('axios');

// Check if domain is reachable over HTTPS / HTTP with axios
const checkReachable = async (domain) => {
  const clean = domain.replace(/^https?:\/\//, '').split('/')[0].toLowerCase().replace(/^www\./, '');
  try {
    const res = await axios.get(`https://${clean}`, {
      timeout: 3500,
      maxRedirects: 4,
      validateStatus: () => true,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
    });
    return { reachable: true, sslValid: true, statusCode: res.status };
  } catch (sslErr) {
    try {
      const resHttp = await axios.get(`http://${clean}`, {
        timeout: 3000,
        maxRedirects: 4,
        validateStatus: () => true,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
      });
      return { reachable: true, sslValid: false, statusCode: resHttp.status };
    } catch (httpErr) {
      return { reachable: false, sslValid: false, statusCode: null };
    }
  }
};

// Domain registration age via RDAP with WHOIS fallback
const getDomainAge = async (domain, domainExists = true) => {
  if (!domainExists) {
    return { domainAgeDays: null, domainAgeLabel: 'Unregistered / Non-existent Domain' };
  }

  const clean = domain.replace(/^https?:\/\//, '').split('/')[0].toLowerCase().replace(/^www\./, '');

  // 1. Primary: RDAP (HTTPS port 443 - zero firewall blockage)
  try {
    const rdapRes = await axios.get(`https://rdap.org/domain/${clean}`, {
      timeout: 4000,
      headers: { 'User-Agent': 'HireShield-Sentinel/1.0' }
    });
    const events = rdapRes.data?.events || [];
    const regEvent = events.find(e => e.eventAction === 'registration' || e.eventAction === 'transfer');
    if (regEvent && regEvent.eventDate) {
      const created = new Date(regEvent.eventDate);
      if (!isNaN(created.getTime())) {
        const days = Math.floor((Date.now() - created.getTime()) / 86400000);
        let label;
        if (days < 30) label = `${days} days old — VERY NEW (High Risk)`;
        else if (days < 180) label = `${Math.floor(days / 30)} months old — NEW`;
        else if (days < 365) label = `${Math.floor(days / 30)} months old`;
        else label = `${Math.floor(days / 365)} year(s) old (Established)`;
        return { domainAgeDays: days, domainAgeLabel: label, createdDate: regEvent.eventDate };
      }
    }
  } catch (rdapErr) {
    // Continue to whois fallback
  }

  // 2. Secondary: whois-json
  if (whois) {
    try {
      const data = await Promise.race([
        whois(clean),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500))
      ]);
      const createdRaw = data.creationDate || data.created || data['creation date'] || data['domain registration date'];
      if (createdRaw) {
        const created = new Date(Array.isArray(createdRaw) ? createdRaw[0] : createdRaw);
        if (!isNaN(created.getTime())) {
          const days = Math.floor((Date.now() - created.getTime()) / 86400000);
          let label;
          if (days < 30) label = `${days} days old — VERY NEW (High Risk)`;
          else if (days < 180) label = `${Math.floor(days / 30)} months old — NEW`;
          else if (days < 365) label = `${Math.floor(days / 30)} months old`;
          else label = `${Math.floor(days / 365)} year(s) old (Established)`;
          return { domainAgeDays: days, domainAgeLabel: label, createdDate: created.toISOString() };
        }
      }
    } catch {}
  }

  return { domainAgeDays: null, domainAgeLabel: 'Unknown (RDAP/WHOIS unavailable or privacy-protected)' };
};

const getSuspiciousPatterns = (companyName, domain) => {
  const flags = [];
  const d = domain.toLowerCase().replace(/^www\./, '');
  const tldless = d.split('.').slice(0, -1).join('.');

  for (const brand of MAJOR_BRANDS) {
    if (tldless.includes(brand) && tldless !== brand) {
      flags.push(`Domain impersonates "${brand}" brand (lookalike pattern)`);
      break;
    }
  }

  const keywordCount = SUSPICIOUS_KEYWORDS.filter(k => tldless.includes(k)).length;
  if (keywordCount >= 2) flags.push('Domain stacks multiple job-related keywords (suspicious)');

  const tld = d.split('.').pop();
  if (['xyz', 'tk', 'ml', 'ga', 'cf', 'gq', 'pw', 'top', 'click', 'work'].includes(tld)) {
    flags.push(`Unusual/free TLD (.${tld}) commonly used for scam sites`);
  }

  if (/\d/.test(tldless)) flags.push('Domain contains numbers (uncommon for legitimate companies)');

  return flags;
};

// Levenshtein distance algorithm for detecting lookalike domain spoofing
const levenshtein = (a, b) => {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
};

const detectLookalike = (domain) => {
  const d = domain.toLowerCase().replace(/^www\./, '').split('.')[0];
  for (const brand of MAJOR_BRANDS) {
    const dist = levenshtein(d, brand);
    if (d !== brand && dist <= 2 && d.length > 3) {
      return { isLookalike: true, suspect: brand };
    }
    if (d.includes(brand) && d !== brand) {
      return { isLookalike: true, suspect: brand };
    }
  }
  return { isLookalike: false, suspect: null };
};

module.exports = {
  FREE_PROVIDERS,
  checkReachable,
  getDomainAge,
  getSuspiciousPatterns,
  detectLookalike
};
