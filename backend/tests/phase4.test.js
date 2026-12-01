const assert = require('assert');
const crypto = require('crypto');
const {
  PREMIUM_AMOUNT_PAISE,
  verifyCheckoutSignature,
  verifyWebhookSignature,
  handleWebhook
} = require('../controllers/paymentController');
const { exportResumePdfHtml, enhanceBulletsServer, matchResumeWithJd, validateTailorRewrite, addKeywordWithAi, suggestLines } = require('../controllers/resumeController');
const { validateHighlightedPhrases, mapVerdictLabel } = require('../controllers/scanController');
const { createRateLimiter } = require('../middleware/rateLimit');
const { db } = require('../config/db');

async function run() {
  // 1. Server-only price check
  assert.strictEqual(PREMIUM_AMOUNT_PAISE, 9900, 'Premium must be ₹99 (9900 paise)');

  // 2. Checkout HMAC-SHA256 signature verification
  const secret = 'test_rzp_secret_123';
  const orderId = `order_test_${Date.now()}`;
  const paymentId = 'pay_test_999';
  const validSig = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  assert.strictEqual(
    verifyCheckoutSignature({ orderId, paymentId, signature: validSig, secret }),
    true,
    'Valid checkout signature must pass'
  );
  assert.strictEqual(
    verifyCheckoutSignature({ orderId, paymentId, signature: 'tampered_sig', secret }),
    false,
    'Tampered checkout signature must fail'
  );

  // 3. Webhook raw-body signature verification
  const rawPayload = Buffer.from(JSON.stringify({
    event: 'payment.captured',
    payload: { payment: { entity: { id: paymentId, order_id: orderId } } }
  }));
  const webhookSecret = 'test_webhook_secret_456';
  const validWebhookSig = crypto.createHmac('sha256', webhookSecret).update(rawPayload).digest('hex');
  assert.strictEqual(
    verifyWebhookSignature({ rawBody: rawPayload, signature: validWebhookSig, secret: webhookSecret }),
    true,
    'Valid webhook raw-body signature must pass'
  );
  assert.strictEqual(
    verifyWebhookSignature({ rawBody: rawPayload, signature: 'bad_sig', secret: webhookSecret }),
    false,
    'Invalid webhook signature must fail'
  );

  // 4. Server-side premium enforcement (unpaid user blocked with 403, paid user allowed)
  const unpaidUser = await db.createUser({
    email: `unpaid_${Date.now()}@test.local`,
    passwordHash: 'hash',
    fullName: 'Unpaid Tester'
  });

  const makeRes = () => {
    const res = { statusCode: 200, body: null };
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (data) => { res.body = data; return res; };
    return res;
  };

  // Unpaid user can export free template ('clean_ats')
  const freeRes = makeRes();
  await exportResumePdfHtml(
    { user: { id: unpaidUser.id }, body: { templateId: 'clean_ats', renderedBodyHtml: '<p>Hi</p>' } },
    freeRes
  );
  assert.strictEqual(freeRes.statusCode, 200);
  assert.strictEqual(freeRes.body.allowed, true);

  // Unpaid user receives redacted matchResumeWithJd (top 2 issues only, no missingSkills, no highlightTokens)
  const unpaidMatchRes = makeRes();
  await matchResumeWithJd(
    {
      user: { id: unpaidUser.id },
      body: {
        resumeText: 'Software Engineer\nWorked on React apps.\nEDUCATION\nB.Tech',
        jobText: 'Looking for React, TypeScript, Docker, AWS, PostgreSQL, Kubernetes'
      }
    },
    unpaidMatchRes
  );
  assert.strictEqual(unpaidMatchRes.body.isPremium, false);
  assert(unpaidMatchRes.body.subScores, 'Free user must receive section subScores');
  assert(unpaidMatchRes.body.auditIssues.length <= 2, 'Free user must receive at most top 2 issues');
  assert.strictEqual(unpaidMatchRes.body.missingSkills.length, 0, 'Unpaid user must NOT receive missingSkills');
  assert(unpaidMatchRes.body.lockedMissingSkillCount > 0, 'Must report lockedMissingSkillCount');
  assert.strictEqual(unpaidMatchRes.body.highlightTokens.length, 0, 'Unpaid user must NOT receive highlightTokens');
  assert.strictEqual(unpaidMatchRes.body.sectionGuidance, null, 'Unpaid user must NOT receive sectionGuidance');

  // Unpaid user gets 403 on premium template ('navy_sidebar')
  const blockedExportRes = makeRes();
  await exportResumePdfHtml(
    { user: { id: unpaidUser.id }, body: { templateId: 'navy_sidebar', renderedBodyHtml: '<p>Hi</p>' } },
    blockedExportRes
  );
  assert.strictEqual(blockedExportRes.statusCode, 403, 'Unpaid user must receive 403 on premium export');

  // Unpaid user gets 403 on bullet enhancement
  const blockedEnhanceRes = makeRes();
  await enhanceBulletsServer(
    { user: { id: unpaidUser.id }, body: { bullets: ['worked on API'] } },
    blockedEnhanceRes
  );
  assert.strictEqual(blockedEnhanceRes.statusCode, 403, 'Unpaid user must receive 403 on bullet enhancement');

  // 5. Webhook idempotently grants premium only on payment.captured
  process.env.RAZORPAY_WEBHOOK_SECRET = webhookSecret;
  await db.createPayment({ userId: unpaidUser.id, orderId, amount: 9900, currency: 'INR', status: 'created' });

  const whRes1 = makeRes();
  await handleWebhook({ headers: { 'x-razorpay-signature': validWebhookSig }, body: rawPayload }, whRes1);
  assert.strictEqual(whRes1.statusCode, 200);
  assert.strictEqual(await db.isUserPremium(unpaidUser.id), true, 'User should now be premium');

  // Duplicate webhook call is idempotent
  const whRes2 = makeRes();
  await handleWebhook({ headers: { 'x-razorpay-signature': validWebhookSig }, body: rawPayload }, whRes2);
  assert.strictEqual(whRes2.body.duplicate, true, 'Duplicate webhook should be idempotent');

  // Paid user can now export premium template & enhance bullets
  const paidExportRes = makeRes();
  await exportResumePdfHtml(
    { user: { id: unpaidUser.id }, body: { templateId: 'navy_sidebar', renderedBodyHtml: '<p>Hi</p>' } },
    paidExportRes
  );
  assert.strictEqual(paidExportRes.statusCode, 200);
  assert.strictEqual(paidExportRes.body.allowed, true);

  const paidEnhanceRes = makeRes();
  await enhanceBulletsServer(
    { user: { id: unpaidUser.id }, body: { bullets: ['worked on backend APIs'] } },
    paidEnhanceRes
  );
  assert.strictEqual(paidEnhanceRes.statusCode, 200);
  assert.strictEqual(paidEnhanceRes.body.enhanced[0], 'Engineered backend APIs');

  // 6. Feature 1: Placeholder export block + fabrication validator + rate limiter
  const placeholderExportRes = makeRes();
  await exportResumePdfHtml(
    { user: { id: unpaidUser.id }, body: { templateId: 'clean_ats', renderedBodyHtml: '<p>Improved latency by [X%]</p>' } },
    placeholderExportRes
  );
  assert.strictEqual(placeholderExportRes.statusCode, 400, 'Export must be blocked when [X%] placeholder remains');

  assert.strictEqual(
    validateTailorRewrite('Worked on React apps', 'Engineered React apps, improving speed by [X%]', 'React apps', 'impact').valid,
    true,
    'Rewrite with [X%] placeholder must be allowed'
  );
  assert.strictEqual(
    validateTailorRewrite('Worked on React apps', 'Engineered React apps, improving speed by 42%', 'React apps', 'impact').valid,
    false,
    'Rewrite inventing unverified number 42% must be rejected'
  );
  assert.strictEqual(
    validateTailorRewrite('Worked on React apps', 'AWS Certified engineer building React apps', 'React apps', 'impact').valid,
    false,
    'Rewrite inventing unverified certificate must be rejected'
  );
  assert.strictEqual(
    validateTailorRewrite('Worked on React apps', 'Engineered React apps at Acme Corp.', 'React apps', 'impact').valid,
    false,
    'Rewrite inventing unverified company must be rejected'
  );

  const limiter = createRateLimiter({ windowMs: 60000, max: 2 });
  let nextCalled = 0;
  const rlRes1 = makeRes(); rlRes1.setHeader = () => {};
  limiter({ user: { id: 999 } }, rlRes1, () => { nextCalled++; });
  limiter({ user: { id: 999 } }, rlRes1, () => { nextCalled++; });
  const rlRes3 = makeRes(); rlRes3.setHeader = () => {};
  limiter({ user: { id: 999 } }, rlRes3, () => { nextCalled++; });
  assert.strictEqual(nextCalled, 2, 'Rate limiter must allow first 2 requests');
  assert.strictEqual(rlRes3.statusCode, 429, 'Rate limiter must block 3rd request with 429');

  // 7. Feature 2: addKeywordWithAi confirmation check + options + noBankSkillsInJd flag
  const unconfirmedKwRes = makeRes();
  await addKeywordWithAi(
    { user: { id: unpaidUser.id }, body: { keyword: 'Kubernetes', confirmedHasSkill: false, resumeText: 'React developer' } },
    unconfirmedKwRes
  );
  assert.strictEqual(unconfirmedKwRes.statusCode, 400, 'Must require skill confirmation before generating lines');

  const confirmedKwRes = makeRes();
  await addKeywordWithAi(
    { user: { id: unpaidUser.id }, body: { keyword: 'Kubernetes', confirmedHasSkill: true, resumeText: 'React developer', jobText: 'Kubernetes Docker' } },
    confirmedKwRes
  );
  assert.strictEqual(confirmedKwRes.statusCode, 200);
  assert(Array.isArray(confirmedKwRes.body.options) && confirmedKwRes.body.options.length >= 2, 'Must return 2-3 keyword options');

  const noBankRes = makeRes();
  await matchResumeWithJd(
    { user: { id: unpaidUser.id }, body: { resumeText: 'Alex\nalex@test.com\nReact developer', jobText: 'Sous Chef with knife skills and pastry plating' } },
    noBankRes
  );
  assert.strictEqual(noBankRes.body.noBankSkillsInJd, true, 'Must flag noBankSkillsInJd when JD has no SKILL_BANK matches');

  // 8. Feature 3: suggestLines sparse-input questions + 3-5 options
  const sparseSuggestRes = makeRes();
  await suggestLines(
    { user: { id: unpaidUser.id }, body: { section: 'summary', targetRole: '', currentText: '' } },
    sparseSuggestRes
  );
  assert.strictEqual(sparseSuggestRes.statusCode, 200);
  assert.strictEqual(sparseSuggestRes.body.needsInfo, true, 'Sparse input must ask clarifying questions first');
  assert(sparseSuggestRes.body.questions.length >= 1 && sparseSuggestRes.body.questions.length <= 2, 'Must ask 1-2 short questions');

  const roleSuggestRes = makeRes();
  await suggestLines(
    { user: { id: unpaidUser.id }, body: { section: 'achievements', targetRole: 'Frontend Engineer', currentText: '' } },
    roleSuggestRes
  );
  assert.strictEqual(roleSuggestRes.statusCode, 200);
  assert.strictEqual(roleSuggestRes.body.needsInfo, false);
  assert(roleSuggestRes.body.options.length >= 3 && roleSuggestRes.body.options.length <= 5, 'Must return 3-5 options');

  // 9. Feature 4: Highlighted phrase exact-match validator & verdict label mapping
  const sampleJob = 'Urgent opening! Send $250 registration fee via Western Union to hr@gmail.com.';
  const validatedPhrases = validateHighlightedPhrases(
    [
      { phrase: 'send $250 registration fee', category: 'payment_request', explanation: 'Upfront fee.' },
      { phrase: 'This hallucinated phrase is not in the job', category: 'other', explanation: 'Fake.' }
    ],
    sampleJob
  );
  assert.strictEqual(validatedPhrases.length, 1, 'Must keep only exact verbatim substrings');
  assert.strictEqual(validatedPhrases[0].phrase, 'Send $250 registration fee', 'Must preserve original casing from sourceText');
  assert.strictEqual(mapVerdictLabel('safe'), 'Likely Genuine');
  assert.strictEqual(mapVerdictLabel('caution'), 'Suspicious');
  assert.strictEqual(mapVerdictLabel('risky'), 'Likely Fake');

  console.log('PASS: All Phase 4 Razorpay signature, webhook idempotency & server-side premium tests passed!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
