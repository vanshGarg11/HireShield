/**
 * HireShield Sentinel - Cyber Threat & Employment Fraud Intelligence Controller
 * Hybrid: Uses Gemini AI when GEMINI_API_KEY is configured, with rule-based fallback.
 */
const { isAiEnabled, generateText } = require('../utils/aiClient');
const { cleanString } = require('../utils/validate');

const handleChatMessage = async (req, res) => {
  try {
    const { message: rawMessage, currentScanContext } = req.body || {};
    if (typeof rawMessage !== 'string') {
      return res.status(400).json({ error: 'Message must be a text string.' });
    }
    const message = cleanString(rawMessage, 2000);

    if (!message) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }

    if (isAiEnabled()) {
      const contextSummary = currentScanContext
        ? `Current Scan Context:\n- Verdict: ${currentScanContext.verdict}\n- Confidence: ${currentScanContext.confidence}%\n- Red Flags: ${(currentScanContext.red_flags || []).join('; ') || 'None'}\n- Excerpt: ${String(currentScanContext.input_text || '').slice(0, 800)}`
        : 'No active job scan selected.';

      const aiReply = await generateText({
        systemInstruction:
          'You are HireShield Sentinel, an expert cybersecurity & recruitment-fraud analyst and ATS resume advisor. Be concise, practical, and use clear bullet points. Never fabricate facts.',
        prompt: `${contextSummary}\n\nUser Question: ${message.trim()}`,
        temperature: 0.35,
        maxOutputTokens: 550,
        timeoutMs: 20000
      });

      if (aiReply) {
        return res.json({
          reply: aiReply,
          mode: 'ai',
          timestamp: new Date().toISOString()
        });
      }
    }

    const query = message.toLowerCase();
    let reply = '';

    // Context-aware query regarding currently scanned job
    if ((query.includes('current') || query.includes('this job') || query.includes('scan') || query.includes('result') || query.includes('audit')) && currentScanContext) {
      const { verdict, confidence, red_flags } = currentScanContext;
      if (verdict === 'risky') {
        reply = `🚨 **HireShield Sentinel Risk Assessment (High Risk - ${confidence}%):**\n\nThis posting triggered critical scam indicators:\n${(red_flags || []).map(f => `• **${f}**`).join('\n')}\n\n**Sentinel Directives:**\n1. **Cease Communications Immediately:** Do not click external recruitment links.\n2. **Financial Safeguard:** Never wire funds, purchase gift cards, or deposit mailed cashier checks.\n3. **Identity Protection:** Do not transmit copies of your ID card, passport, or banking routing numbers.`;
      } else if (verdict === 'caution') {
        reply = `⚠️ **HireShield Sentinel Assessment (Caution - ${confidence}%):**\n\nThe posting exhibits sparse requirements or suspicious markers:\n${(red_flags || []).length > 0 ? (red_flags || []).map(f => `• **${f}**`).join('\n') : '• Missing structured role duties and employer verification markers.'}\n\n**Sentinel Verification Directive:** Cross-reference the company's verified LinkedIn page and ensure recruiter emails originate from official corporate MX domains (@company.com).`;
      } else {
        reply = `🛡️ **HireShield Sentinel Assessment (Verified Legitimate - ${confidence}%):**\n\nThe posting matches standard enterprise employment patterns with legitimate requirements and role structure.\n\n**Next Steps:** Navigate to our **ATS Resume Suite** to benchmark your technical keywords and tailor your resume for this opportunity!`;
      }
    }
    // Offer letter & contract traps
    else if (query.includes('offer letter') || query.includes('contract') || query.includes('clause') || query.includes('agreement') || query.includes('traps')) {
      reply = `📜 **Sentinel Offer Letter & Contract Forensic Checklist:**\n\n1. **Upfront Payment Clauses:** Any requirement to pay for "training deposits", "onboarding visas", or "equipment keys" is 100% fraudulent.\n2. **Recruiter Domain Mismatch:** Check the letterhead against the sender email domain. Authentic letters come from official corporate domains, never Gmail/Outlook.\n3. **Premature Direct Deposit Forms:** Scammers request Social Security Numbers and voided bank checks before an official interview.\n4. **Counterfeit Watermarks:** Scammers often paste blurred logos of reputable firms (e.g. Amazon, Google, Deloitte) onto generic contract templates.`;
    }
    // Recruiter email & domain lookup
    else if (query.includes('email') || query.includes('domain') || query.includes('whois') || query.includes('website')) {
      reply = `🌐 **Sentinel Recruiter & Domain Verification Protocol:**\n\n1. **Domain Age Check:** Use our **Domain Intel** workspace. Legitimate employers have active domains registered for 3+ years. Scam domains are typically < 30 days old.\n2. **Lookalike Spoofing:** Watch for subtle typos (e.g., *bloomberg-careers-portal.com* or *microsoft-hr.net* instead of the official root domain).\n3. **Free Webmail Traps:** If a recruiter claiming Fortune 500 affiliation emails you from @gmail.com or @yahoo.com, it is a high-risk impersonation scheme.`;
    }
    // Telegram / WhatsApp scams
    else if (query.includes('telegram') || query.includes('whatsapp') || query.includes('signal') || query.includes('chat interview')) {
      reply = `🚩 **Recruiting via Messaging Apps (Telegram / WhatsApp / Signal):**\n\nLegitimate corporate enterprises conduct interviews via structured video platforms (Google Meet, Zoom, Teams) or official applicant tracking systems—**never exclusively over Telegram or WhatsApp**.\n\nScammers use encrypted chat to hide their identity and disappear after stealing money or identity credentials. Treat any offer requiring Telegram interviews as a high-probability scam.`;
    }
    // Check / Wire transfer scams
    else if (query.includes('check') || query.includes('cheque') || query.includes('wire') || query.includes('equipment') || query.includes('western union') || query.includes('zelle') || query.includes('cashier')) {
      reply = `💸 **Fake Cashier Check & Home Equipment Scams:**\n\n**The Scheme:** The fake employer mails you a fraudulent cashier check (e.g. $3,500) and asks you to deposit it and immediately wire $2,500 to their "approved vendor" for home office equipment.\n\n**The Reality:** The check bounces 3–5 days later, and your bank holds **you** personally liable for the full amount sent to the scammer. Authentic employers ship equipment directly or provide corporate expense cards.`;
    }
    // Resume & ATS advice
    else if (query.includes('resume') || query.includes('ats') || query.includes('score') || query.includes('tailor') || query.includes('cv')) {
      reply = `📄 **HireShield ATS Resume Optimization Directives:**\n\n1. **Single-Column Format:** Multi-column tables often break applicant tracking system text parsers.\n2. **Match Exact Keywords:** Incorporate exact skills mentioned in the job post (e.g., "TypeScript", "PostgreSQL", "Docker") into your Experience bullet points.\n3. **Quantify Impact:** Use numbers (e.g., "Improved system throughput by 42%").\n4. **Standard Headings:** Use conventional headers like *Professional Summary*, *Work Experience*, *Education*, and *Technical Skills*.`;
    }
    // Salary benchmarking & unrealistic pay
    else if (query.includes('salary') || query.includes('pay') || query.includes('compensation') || query.includes('hourly') || query.includes('earn')) {
      reply = `💰 **Salary Anomaly Detection:**\n\nScammers frequently dangle unrealistic pay to bait applicants (e.g. $45–$65/hour for basic data entry or package inspection with zero experience required).\n\n**Benchmark Rule of Thumb:** Compare the role against verified market benchmarks on Glassdoor, Levels.fyi, or Bureau of Labor Statistics. If compensation is 2–3x higher than standard industry baseline without requiring qualifications, it is almost certainly a scam.`;
    }
    // Interview preparation
    else if (query.includes('interview') || query.includes('questions') || query.includes('prep')) {
      reply = `🎤 **Essential Questions to Ask During Job Interviews:**\n\n1. *"What does a typical day look like for an engineer in this role?"*\n2. *"What are the key technical challenges the team is tackling this quarter?"*\n3. *"How does the engineering team handle code reviews, testing, and deployments?"*\n4. *"What opportunities exist for mentorship and career advancement?"*`;
    }
    // General scam red flags
    else if (query.includes('red flag') || query.includes('scam') || query.includes('fake') || query.includes('catch') || query.includes('signs')) {
      reply = `🔍 **HireShield Sentinel's Top 5 Employment Scam Warning Signs:**\n\n1. **Upfront Payment Required:** Asking for training fees, background check fees, or equipment starter kits.\n2. **Free Public Email Domains:** Recruiters using @gmail.com, @yahoo.com, or @outlook.com instead of @company.com.\n3. **Unrealistically High Pay:** Offering $60+/hr for entry-level data entry with zero experience.\n4. **Instant Job Offers:** "Hired" after 2 generic chat questions without a video or phone interview.\n5. **Domain Lookalikes:** Domains like google-careers-portal.com or microsoft-jobs.net registered days ago.`;
    }
    // Fallback general guidance
    else {
      reply = `🛡️ **HireShield Sentinel Online.** How can I protect your recruitment journey today?\n\n• **Audit a suspicious job listing or recruiter communication**\n• **Analyze offer letter terms or contract traps**\n• **Explain check deposit, equipment, or wire schemes**\n• **Provide ATS resume optimization keyword advice**\n• **Verify employer domains, WHOIS records, and mail routing**\n\nFeel free to type or paste any job text or offer letter excerpt!`;
    }

    res.json({
      reply,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('AI chat error:', err);
    res.status(500).json({ error: 'Failed to process chat message' });
  }
};

module.exports = {
  handleChatMessage
};
