const express = require('express');
const { handleChatMessage } = require('../controllers/chatController');
const { authenticate } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();
const chatRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 20 });

router.post('/chat', authenticate, chatRateLimiter, handleChatMessage);

module.exports = router;
