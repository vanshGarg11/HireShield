const express = require('express');
const { handleChatMessage } = require('../controllers/chatController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post('/chat', authenticate, handleChatMessage);

module.exports = router;
