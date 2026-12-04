const assert = require('assert');
const fs = require('fs');
const path = require('path');

const {
  hashPassword,
  verifyPassword,
  createToken,
  verifyToken,
  generateOtp,
  hashOtp,
  verifyOtpHash
} = require('../utils/crypto');
const {
  isValidEmail,
  validatePassword,
  isSafePublicHttpUrl,
  sanitizeHtmlFragment,
  parsePositiveInt
} = require('../utils/validate');
const { requireAdmin } = require('../middleware/auth');
const { parseDocument } = require('../controllers/resumeController');
const { runDailyBackup } = require('../utils/backup');
const { initDb } = require('../config/db');

const makeRes = () => {
  const res = { statusCode: 200, body: null };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    res.body = data;
    return res;
  };
  return res;
};

async function run() {
  await initDb();

  // 1. Password hashing & no plaintext fallback
  const hashed = hashPassword('StrongPass123');
  assert(hashed.includes(':'), 'Password hash must include salt:hash');
  assert.strictEqual(verifyPassword('StrongPass123', hashed), true);
  assert.strictEqual(verifyPassword('WrongPass123', hashed), false);
  assert.strictEqual(verifyPassword('plain123', 'plain123'), false, 'Plaintext passwords must be rejected');

  // 2. JWT signing & verification (HS256)
  const token = createToken({ id: 42, email: 'user@example.com', full_name: 'Test', role: 'recruiter', is_admin: false });
  const decoded = verifyToken(token);
  assert.strictEqual(decoded.userId, 42);
  assert.strictEqual(decoded.isAdmin, false);
  assert.throws(() => verifyToken(token + 'tampered'));

  // 3. OTP generation & constant-time hash verification
  const otp = generateOtp();
  assert(/^\d{6}$/.test(otp), 'OTP must be 6 digits');
  const otpHash = hashOtp(otp);
  assert.strictEqual(verifyOtpHash(otp, otpHash), true);
  assert.strictEqual(verifyOtpHash('000000', otpHash), false);

  // 4. Input validation & SSRF protection
  assert.strictEqual(isValidEmail('alice@company.com'), true);
  assert.strictEqual(isValidEmail('bad-email'), false);
  assert(validatePassword('1234') !== null, 'Weak password must fail');
  assert.strictEqual(validatePassword('SecurePass1'), null);
  assert.strictEqual(parsePositiveInt('12'), 12);
  assert.strictEqual(parsePositiveInt('-5'), null);
  assert.strictEqual(parsePositiveInt('abc'), null);

  assert.strictEqual(isSafePublicHttpUrl('http://localhost:3001/admin'), null);
  assert.strictEqual(isSafePublicHttpUrl('http://127.0.0.1/secret'), null);
  assert.strictEqual(isSafePublicHttpUrl('http://169.254.169.254/latest/meta-data'), null);
  assert.strictEqual(isSafePublicHttpUrl('http://192.168.1.1'), null);
  assert.strictEqual(isSafePublicHttpUrl('file:///etc/passwd'), null);
  assert.strictEqual(isSafePublicHttpUrl('https://example.com/jobs/123'), 'https://example.com/jobs/123');

  // 5. HTML sanitization (XSS prevention)
  const dirtyHtml = '<div onclick="alert(1)"><script>steal()</script><a href="javascript:evil()">x</a><p>Safe</p></div>';
  const cleanHtml = sanitizeHtmlFragment(dirtyHtml);
  assert(!cleanHtml.includes('<script'), 'Script tags must be stripped');
  assert(!cleanHtml.includes('onclick'), 'Inline event handlers must be stripped');
  assert(!cleanHtml.includes('javascript:'), 'javascript: URIs must be stripped');
  assert(cleanHtml.includes('<p>Safe</p>'), 'Safe HTML content must be preserved');

  // 6. Admin route guard
  const adminRes = makeRes();
  let nextCalled = false;
  await requireAdmin({ user: { userId: 999999, id: 999999 } }, adminRes, () => {
    nextCalled = true;
  });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(adminRes.statusCode, 403);

  // 7. parseDocument rejects unsupported file types
  const docRes = makeRes();
  await parseDocument(
    { body: { fileName: 'payload.exe', base64Data: Buffer.from('MZ').toString('base64') } },
    docRes
  );
  assert.strictEqual(docRes.statusCode, 400);

  // 8. Daily backup produces snapshot without password_hash
  const backupResult = await runDailyBackup({ force: true });
  assert.strictEqual(backupResult.skipped, false);
  const backupPath = path.join(__dirname, '..', 'backups', backupResult.fileName);
  assert(fs.existsSync(backupPath), 'Backup file must exist');
  const snapshot = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  for (const u of snapshot.tables.users || []) {
    assert.strictEqual(u.password_hash, undefined, 'Backups must not include password_hash');
  }

  console.log('PASS: All Phase 5 security hardening & backup tests passed!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
