const assert = require('assert');
const path = require('path');

// Mock aiClient before loading controllers
const aiClientPath = require.resolve('../utils/aiClient');
let mockGenerateJson = async () => null;
require.cache[aiClientPath] = {
  id: aiClientPath,
  filename: aiClientPath,
  loaded: true,
  exports: {
    isAiEnabled: () => true,
    getModel: () => null,
    generateText: async () => null,
    generateJson: async (opts) => mockGenerateJson(opts)
  }
};

// Mock axios so ML service calls fail gracefully into local heuristics
const axios = require('axios');
axios.post = async () => {
  throw new Error('Mock ML service offline');
};

const { initDb } = require('../config/db');
const {
  tailorResume,
  addKeywordWithAi,
  suggestLines,
  listSavedResumes,
  saveNamedResume,
  deleteSavedResume
} = require('../controllers/resumeController');
const { scanPosting, updateScanStatus } = require('../controllers/scanController');

function makeRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

async function run() {
  await initDb();

  // 1. tailorResume: keeps valid rewrite with [X%] placeholder and rejects fabricated 99% rewrite
  mockGenerateJson = async () => ({
    changes: [
      {
        section: 'summary',
        itemKey: 'summary',
        kind: 'impact',
        before: 'Worked on React apps.',
        after: 'Engineered React apps, improving load performance by [X%].',
        reason: 'Replaced weak verb and added metric placeholder.'
      },
      {
        section: 'experience',
        itemKey: '0:0',
        kind: 'impact',
        before: 'Built APIs.',
        after: 'Built APIs and increased revenue by 99% at Acme Corp.',
        reason: 'Invented metric and company.'
      }
    ]
  });

  const tailorRes = makeRes();
  await tailorResume(
    {
      user: { id: 1 },
      body: {
        builderData: {
          name: 'Test User',
          title: 'Frontend Engineer',
          summary: 'Worked on React apps.',
          experience: [{ company: 'Beta', role: 'Dev', duration: '2023', bullets: ['Built APIs.'] }],
          projects: [],
          skills: ['React'],
          achievements: []
        },
        jobTitle: 'Frontend Engineer',
        jobText: 'React TypeScript'
      }
    },
    tailorRes
  );

  assert.strictEqual(tailorRes.statusCode, 200);
  assert(Array.isArray(tailorRes.body.changes), 'tailorResume must return changes array');
  assert.strictEqual(tailorRes.body.changes.length, 1, 'Fabricated 99%/Acme Corp rewrite must be rejected');
  assert.strictEqual(tailorRes.body.changes[0].target.section, 'summary');
  assert(tailorRes.body.changes[0].after.includes('[X%]'));

  // 2. addKeywordWithAi: returns mocked AI line options when confirmed
  mockGenerateJson = async () => ({
    options: [
      { section: 'skills', line: 'GraphQL', reason: 'Add to technical skills.' },
      { section: 'experience', line: 'Integrated GraphQL endpoints for client dashboards.', reason: 'Show practical usage.' }
    ]
  });

  const kwRes = makeRes();
  await addKeywordWithAi(
    {
      user: { id: 1 },
      body: {
        keyword: 'GraphQL',
        confirmedHasSkill: true,
        resumeText: 'React TypeScript engineer',
        jobText: 'GraphQL React'
      }
    },
    kwRes
  );
  assert.strictEqual(kwRes.statusCode, 200);
  assert.strictEqual(kwRes.body.mode, 'ai');
  assert.strictEqual(kwRes.body.options.length, 2);
  assert.strictEqual(kwRes.body.options[0].line, 'GraphQL');

  // 3. suggestLines: returns mocked 3 options for target role
  mockGenerateJson = async () => ({
    needsInfo: false,
    questions: [],
    options: [
      'Architected modular React components for high-traffic web apps.',
      'Reduced bundle size by [X%] via lazy loading and code splitting.',
      'Partnered with backend engineers to ship TypeScript APIs.'
    ]
  });

  const suggestRes = makeRes();
  await suggestLines(
    {
      user: { id: 1 },
      body: { section: 'experience', targetRole: 'Frontend Engineer', currentText: '' }
    },
    suggestRes
  );
  assert.strictEqual(suggestRes.statusCode, 200);
  assert.strictEqual(suggestRes.body.needsInfo, false);
  assert.strictEqual(suggestRes.body.options.length, 3);

  // 4. scanPosting AI-fallback: when AI returns null & ML service is offline, still returns heuristic score + verdict + disclaimer
  mockGenerateJson = async () => null;
  const scanRes = makeRes();
  await scanPosting(
    {
      user: null,
      body: {
        inputText:
          'Urgent hiring! Remote Data Entry Clerk earning $900 daily. Send a $250 registration fee via Western Union and contact our HR manager on Telegram immediately.'
      }
    },
    scanRes
  );

  assert.strictEqual(scanRes.statusCode, 200, 'scanPosting must succeed even when AI returns null');
  assert.strictEqual(typeof scanRes.body.risk_score, 'number', 'scanPosting must return numeric risk_score');
  assert(['safe', 'caution', 'risky'].includes(scanRes.body.verdict), 'scanPosting must return valid verdict');
  assert(['Likely Genuine', 'Suspicious', 'Likely Fake'].includes(scanRes.body.verdict_label), 'scanPosting must return verdict_label');
  assert.strictEqual(scanRes.body.ai_analysis, null, 'ai_analysis should be null on AI failure');
  assert(typeof scanRes.body.disclaimer === 'string' && scanRes.body.disclaimer.length > 0, 'Must include risk estimate disclaimer');

  // 5. Multiple saved resume profiles CRUD
  const saveProfRes = makeRes();
  await saveNamedResume(
    {
      user: { id: 99901 },
      body: {
        title: 'Frontend Role v1',
        builderData: { fullName: 'Test User', summary: 'Frontend dev' },
        atsScore: 88
      }
    },
    saveProfRes
  );
  assert.strictEqual(saveProfRes.statusCode, 200);
  const createdId = saveProfRes.body.profile.id;

  const listProfRes = makeRes();
  await listSavedResumes({ user: { id: 99901 } }, listProfRes);
  assert(listProfRes.body.profiles.some((p) => p.id === createdId && p.title === 'Frontend Role v1'));

  const delProfRes = makeRes();
  await deleteSavedResume({ user: { id: 99901 }, params: { id: createdId } }, delProfRes);
  assert.strictEqual(delProfRes.body.deleted, true);

  // 6. Scan application status validation
  const badStatusRes = makeRes();
  await updateScanStatus({ user: { id: 99901 }, params: { id: 1 }, body: { status: 'invalid_status' } }, badStatusRes);
  assert.strictEqual(badStatusRes.statusCode, 400);

  console.log('PASS: All mocked AI endpoint & scan fallback tests passed!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
