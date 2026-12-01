const assert = require('assert');
const path = require('path');
const esbuild = require('../../frontend/node_modules/esbuild');
const { computeUnifiedScore, extractKeywords, extractYearsOfExperience, findPlaceholders } = require('../utils/resumeScoring');

const alexMercerResume = `Alex Mercer
Senior Full-Stack Engineer | Austin, TX
alex.mercer@email.com | (512) 555-0192 | linkedin.com/in/alexmercer

PROFESSIONAL SUMMARY
Results-driven software engineer with 6+ years of experience designing and deploying distributed full-stack web applications. Proficient in TypeScript, React, Node.js, Python, PostgreSQL, and Docker.

TECHNICAL SKILLS
Languages: JavaScript, TypeScript, Python, SQL, HTML5, CSS3
Frameworks & Libraries: React, Node.js, Express, Next.js, Redux, FastAPI
Databases & Tools: PostgreSQL, MongoDB, Redis, Docker, Kubernetes, AWS, Git, CI/CD

EXPERIENCE
Senior Software Engineer | CloudTech Solutions (2022 - Present)
- Architected microservices serving 1.2M daily active users using TypeScript, Node.js, and Redis.
- Reduced API response latency by 38% through query optimization and caching strategies.
- Led a team of 5 engineers in migrating legacy monolithic architecture to containerized Docker workloads.

Software Engineer | Apex Digital (2019 - 2022)
- Built interactive customer-facing web applications using React and Tailwind CSS.
- Developed RESTful API endpoints in Node.js connected to PostgreSQL databases.

EDUCATION
Bachelor of Science in Computer Science | University of Texas at Austin (2019)`;

const rohanSharmaResume = `ROHAN SHARMA
Ghaziabad, Uttar Pradesh | +91-98765-43210 | rohan.sharma@email.com | linkedin.com/in/rohan-sharma

PROFESSIONAL SUMMARY
Detail-oriented Operations & Project Specialist with 4+ years of experience optimizing supply chain workflows, managing cross-functional teams, and driving process improvements. Proven ability to reduce operational bottlenecks by 25% and deliver high-priority client projects on schedule.

CORE SKILLS
Operations & Supply Chain: Supply Chain Management, Inventory Control, Vendor Management, Process Optimization
Tools & Analytics: Microsoft Excel, Power BI, SQL, JIRA, SAP ERP
Soft Skills: Stakeholder Communication, Cross-functional Leadership, Risk Mitigation

WORK EXPERIENCE
Operations Specialist
NexGen Retail Corp. – Gurugram, Haryana
June 2022 – Present
• Reduced order fulfillment delays by 22% across 15+ regional vendors through SLA tracking.
• Saved ₹8.5 Lakhs annually by renegotiating logistics contracts and cutting idle inventory by 18%.
• Automated weekly KPI reporting in Power BI, saving 6 hours per week for leadership.

Junior Operations Analyst
LogiTrack India Pvt. Ltd. – Noida, Uttar Pradesh
July 2020 – May 2022
• Coordinated daily dispatch schedules for 300+ shipments across North India hubs.
• Improved warehouse stock accuracy from 88% to 97% using barcode audit workflows.

EDUCATION
Bachelor of Business Administration (BBA)
Guru Gobind Singh Indraprastha University – New Delhi | Graduated: May 2021`;

const softwareJd = `Job Title: Senior Software Engineer
Requirements:
- 4+ years of TypeScript, React, and Node.js experience
- Production knowledge of Docker, PostgreSQL, and AWS
- Experience building scalable cloud APIs and microservices`;

// 1. Backend unified scoring tests (Alex Mercer)
const alexScore = computeUnifiedScore({ resumeText: alexMercerResume, jobText: softwareJd });
assert(alexScore.wordCount < 200);
assert(alexScore.matchScore < 100, `165-word resume must not score 100, got ${alexScore.matchScore}`);
assert.strictEqual(
  alexScore.matchScore,
  Math.round(
    alexScore.subScores.keywords * 0.4 +
    alexScore.subScores.impact * 0.25 +
    alexScore.subScores.actionVerbs * 0.2 +
    alexScore.subScores.format * 0.15
  )
);
assert.strictEqual(extractYearsOfExperience(softwareJd), 4);
assert.strictEqual(extractYearsOfExperience(alexMercerResume), 6);
assert.strictEqual(alexScore.yearsMet, true);
assert(extractKeywords(softwareJd).some(k => k.toLowerCase().includes('cloud apis')));
assert(alexScore.foundCliches.includes('results-driven'));

// 2. Backend unified scoring tests (Rohan Sharma vs Software JD: 0 keyword match != 0 overall score, metrics detected!)
const rohanScore = computeUnifiedScore({ resumeText: rohanSharmaResume, jobText: softwareJd });
assert.strictEqual(rohanScore.subScores.keywords, 0, 'Operations resume vs Software JD should have 0% keyword match');
assert(rohanScore.matchScore > 0, `Zero keyword match must NOT make overall score 0 (got ${rohanScore.matchScore})`);
assert(rohanScore.foundMetrics.length >= 4, `Expected >= 4 metrics (22%, 18%, ₹8.5 Lakhs, 6 hours, etc.), got ${rohanScore.foundMetrics.length}`);
assert.strictEqual(rohanScore.subScores.impact, 100, 'Rohan metrics should yield 100% impact score');

// 3. Frontend resumeParser.ts tests (both Alex Mercer & Rohan Sharma)
const parserOut = esbuild.buildSync({
  entryPoints: [path.resolve(__dirname, '../../frontend/src/lib/resumeParser.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false
});
const parserMod = { exports: {} };
new Function('module', 'exports', parserOut.outputFiles[0].text)(parserMod, parserMod.exports);
const { parseResumeDocument } = parserMod.exports;

// Alex Mercer parser assertions
const parsedAlex = parseResumeDocument(alexMercerResume);
assert.strictEqual(parsedAlex.contact.name, 'Alex Mercer');
assert.strictEqual(parsedAlex.contact.email, 'alex.mercer@email.com');
assert.strictEqual(parsedAlex.contact.phone, '(512) 555-0192');
assert.strictEqual(parsedAlex.experience.length, 2, 'Alex Mercer must have exactly 2 roles');
assert.strictEqual(parsedAlex.experience[0].title, 'Senior Software Engineer');
assert.strictEqual(parsedAlex.experience[0].company, 'CloudTech Solutions');
assert.strictEqual(parsedAlex.experience[0].startDate, '2022');
assert.strictEqual(parsedAlex.experience[0].endDate, 'Present');
assert.strictEqual(parsedAlex.experience[1].title, 'Software Engineer');
assert.strictEqual(parsedAlex.experience[1].company, 'Apex Digital');
assert.strictEqual(parsedAlex.experience[1].startDate, '2019');
assert.strictEqual(parsedAlex.experience[1].endDate, '2022');
assert.strictEqual(parsedAlex.education[0].degree, 'Bachelor of Science in Computer Science');
assert.strictEqual(parsedAlex.education[0].institution, 'University of Texas at Austin');
assert.strictEqual(parsedAlex.education[0].year, '2019');
assert.strictEqual(parsedAlex.skillsCategories[1].category, 'Frameworks & Libraries');
assert(parsedAlex.skillsCategories[1].skills.includes('FastAPI'));

// Rohan Sharma parser assertions
const parsedRohan = parseResumeDocument(rohanSharmaResume);
assert.strictEqual(parsedRohan.contact.name, 'ROHAN SHARMA');
assert.strictEqual(parsedRohan.contact.email, 'rohan.sharma@email.com');
assert.strictEqual(parsedRohan.contact.phone, '+91-98765-43210');
assert.strictEqual(parsedRohan.contact.location, 'Ghaziabad, Uttar Pradesh');
assert(!parsedRohan.summary.includes('CORE SKILLS'), 'CORE SKILLS must NOT merge into Professional Summary');
assert.strictEqual(parsedRohan.experience.length, 2, `Rohan Sharma must have exactly 2 roles, got ${parsedRohan.experience.length}`);
assert.strictEqual(parsedRohan.experience[0].title, 'Operations Specialist');
assert.strictEqual(parsedRohan.experience[0].company, 'NexGen Retail Corp.');
assert.strictEqual(parsedRohan.experience[0].location, 'Gurugram, Haryana');
assert.strictEqual(parsedRohan.experience[0].startDate, 'June 2022');
assert.strictEqual(parsedRohan.experience[0].endDate, 'Present');
assert.strictEqual(parsedRohan.experience[0].bullets.length, 3);
assert.strictEqual(parsedRohan.experience[1].title, 'Junior Operations Analyst');
assert.strictEqual(parsedRohan.experience[1].company, 'LogiTrack India Pvt. Ltd.');
assert.strictEqual(parsedRohan.experience[1].location, 'Noida, Uttar Pradesh');
assert.strictEqual(parsedRohan.experience[1].startDate, 'July 2020');
assert.strictEqual(parsedRohan.experience[1].endDate, 'May 2022');
assert(parsedRohan.allSkills.includes('Supply Chain Management'), 'Non-technical skills must be included');
assert(parsedRohan.allSkills.includes('Stakeholder Communication'), 'Soft skills must be included');
assert.strictEqual(parsedRohan.education[0].degree, 'Bachelor of Business Administration (BBA)');
assert.strictEqual(parsedRohan.education[0].institution, 'Guru Gobind Singh Indraprastha University – New Delhi');
assert.strictEqual(parsedRohan.education[0].year, 'May 2021');

// 4. Verify frontend resumeScoring.ts produces identical score & wordCount as backend resumeScoring.js
const scoringOut = esbuild.buildSync({
  entryPoints: [path.resolve(__dirname, '../../frontend/src/lib/resumeScoring.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false
});
const scoringMod = { exports: {} };
new Function('module', 'exports', scoringOut.outputFiles[0].text)(scoringMod, scoringMod.exports);
const { computeUnifiedResumeScore, findPlaceholders: findPlaceholdersFe, builderDataToText } = scoringMod.exports;

const assertParity = (label, be, fe) => {
  assert.strictEqual(fe.overall, be.matchScore, `${label}: overall score must match (be=${be.matchScore}, fe=${fe.overall})`);
  assert.strictEqual(fe.keywords, be.subScores.keywords, `${label}: keywords score must match`);
  assert.strictEqual(fe.impact, be.subScores.impact, `${label}: impact score must match`);
  assert.strictEqual(fe.actionVerbs, be.subScores.actionVerbs, `${label}: actionVerbs score must match`);
  assert.strictEqual(fe.format, be.subScores.format, `${label}: format score must match`);
  assert.strictEqual(fe.wordCount, be.wordCount, `${label}: wordCount must match`);
};

assertParity('Alex vs Software JD', alexScore, computeUnifiedResumeScore(alexMercerResume, softwareJd));
assertParity('Rohan vs Software JD', rohanScore, computeUnifiedResumeScore(rohanSharmaResume, softwareJd));

// 5. Placeholders like [X%] must NOT count as metrics in either scoring file
const placeholderResume = `Alex Mercer
alex@email.com | (512) 555-0192
SUMMARY
Software engineer skilled in TypeScript and React.
EXPERIENCE
- Improved API latency by [X%] across [N] microservices.`;
const bePlaceholder = computeUnifiedScore({ resumeText: placeholderResume, jobText: softwareJd });
const fePlaceholder = computeUnifiedResumeScore(placeholderResume, softwareJd);
assert.strictEqual(bePlaceholder.foundMetrics.length, 0, 'Backend must not count [X%] or [N] as metrics');
assert.strictEqual(fePlaceholder.metricsFound.length, 0, 'Frontend must not count [X%] or [N] as metrics');
assert.strictEqual(bePlaceholder.subScores.impact, 15, 'Placeholder-only resume must get baseline 15 impact score');
assertParity('Placeholder resume', bePlaceholder, fePlaceholder);
assert(findPlaceholders(placeholderResume).includes('[X%]'), 'Backend findPlaceholders must detect [X%]');
assert(findPlaceholdersFe(placeholderResume).includes('[X%]'), 'Frontend findPlaceholders must detect [X%]');

// 6. Job description with NO SKILL_BANK matches (no divide-by-zero or NaN)
const nonSkillBankJd = `Job Title: Sous Chef
Requirements:
- 3+ years of culinary preparation, pastry plating, and kitchen inventory management.`;
const beNoBank = computeUnifiedScore({ resumeText: alexMercerResume, jobText: nonSkillBankJd });
const feNoBank = computeUnifiedResumeScore(alexMercerResume, nonSkillBankJd);
assert(!Number.isNaN(beNoBank.matchScore) && Number.isFinite(beNoBank.matchScore), 'Score must be finite');
assertParity('Non-SKILL_BANK JD', beNoBank, feNoBank);

// 7. Feature 3: Old resumes without achievements load & score cleanly; achievements contribute to both scoring files identically
const legacyBuilder = {
  fullName: 'Alex Mercer',
  email: 'alex@email.com',
  phone: '512-555-0192',
  location: 'Austin',
  website: 'linkedin.com/in/alex',
  title: 'Engineer',
  summary: 'Full-stack engineer.',
  skills: ['TypeScript', 'React'],
  experience: [{ company: 'Apex', role: 'Dev', duration: '2022', description: 'Built React apps.' }],
  education: [{ institution: 'UT', degree: 'BS', year: '2019' }],
  projects: []
};
const legacyText = builderDataToText(legacyBuilder);
assert(!legacyText.includes('ACHIEVEMENTS'), 'Legacy resume without achievements must serialize cleanly');
assertParity('Legacy builder', computeUnifiedScore({ resumeText: legacyText, jobText: softwareJd }), computeUnifiedResumeScore(legacyText, softwareJd));

const withAchBuilder = { ...legacyBuilder, achievements: ['Reduced deployment failures by 40% across 12 releases'] };
const withAchText = builderDataToText(withAchBuilder);
assert(withAchText.includes('ACHIEVEMENTS'), 'Achievements must be included in builderDataToText');
assertParity('Builder with achievements', computeUnifiedScore({ resumeText: withAchText, jobText: softwareJd }), computeUnifiedResumeScore(withAchText, softwareJd));

console.log('PASS: All Alex Mercer & Rohan Sharma parser + scoring tests passed!', {
  alex: { score: alexScore.matchScore, subScores: alexScore.subScores, roles: parsedAlex.experience.length, skills: parsedAlex.allSkills.length },
  rohan: { score: rohanScore.matchScore, subScores: rohanScore.subScores, roles: parsedRohan.experience.length, skills: parsedRohan.allSkills.length, metrics: rohanScore.foundMetrics.length }
});
