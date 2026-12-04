const express = require('express');
const {
  matchResumeWithJd,
  parseDocument,
  exportResumePdfHtml,
  enhanceBulletsServer,
  getSavedResume,
  saveResume,
  listSavedResumes,
  saveNamedResume,
  deleteSavedResume,
  tailorResume,
  addKeywordWithAi,
  suggestLines
} = require('../controllers/resumeController');
const { authenticate } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();
const aiRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 15 });

router.post('/resume/match-jd', authenticate, matchResumeWithJd);
router.post('/resume/parse-document', authenticate, aiRateLimiter, parseDocument);
router.post('/resume/export', authenticate, exportResumePdfHtml);
router.post('/resume/enhance-bullets', authenticate, aiRateLimiter, enhanceBulletsServer);
router.post('/resume/tailor', authenticate, aiRateLimiter, tailorResume);
router.post('/resume/add-keyword', authenticate, aiRateLimiter, addKeywordWithAi);
router.post('/resume/suggest-lines', authenticate, aiRateLimiter, suggestLines);
router.get('/resume/saved', authenticate, getSavedResume);
router.put('/resume/saved', authenticate, saveResume);
router.get('/resume/saved-list', authenticate, listSavedResumes);
router.post('/resume/saved-list', authenticate, saveNamedResume);
router.delete('/resume/saved-list/:id', authenticate, deleteSavedResume);

module.exports = router;
