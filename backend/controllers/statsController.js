const { db } = require('../config/db');
const { parsePositiveInt, cleanString } = require('../utils/validate');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';

const submitFeedback = async (req, res) => {
  try {
    const rawScanId = req.body?.scanId ?? req.body?.scan_id;
    const scanId = parsePositiveInt(rawScanId);
    const wasCorrect = req.body?.wasCorrect ?? req.body?.was_correct;
    const comment = cleanString(req.body?.comment, 1000);
    if (!scanId || typeof wasCorrect !== 'boolean') {
      return res.status(400).json({ error: 'Valid numeric scanId and boolean wasCorrect are required' });
    }

    await db.createFeedback({
      scanId,
      userId: req.user ? (req.user.userId || req.user.id) : null,
      wasCorrect,
      comment
    });

    res.status(201).json({ message: 'Feedback recorded successfully' });
  } catch (err) {
    console.error('Feedback recording error:', err);
    res.status(500).json({ error: 'Failed to record user feedback' });
  }
};

const getStats = async (req, res) => {
  try {
    const stats = await db.getStats();
    res.json(stats);
  } catch (err) {
    console.error('Fetch stats error:', err);
    res.status(500).json({ error: 'Failed to retrieve aggregate system stats' });
  }
};

const getModelInfo = async (req, res) => {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/model-info`);
    if (!response.ok) {
      throw new Error(`ML Service responded with ${response.status}`);
    }
    const data = await response.json();
    res.json(data);
  } catch (err) {
    // Standalone fallback specs when Python service is starting
    res.json({
      algorithm: 'Logistic Regression + TF-IDF (10K Features)',
      accuracy: 96.04,
      recall_fake_class: 89.63,
      roc_auc: 98.55,
      dataset: 'EMSCAD (17,880 entries)',
      top_fraud_indicators: [
        { term: 'wire transfer', weight: 4.12 },
        { term: 'western union', weight: 3.85 },
        { term: 'registration fee', weight: 3.42 },
        { term: 'cashier check', weight: 3.19 },
        { term: 'earn money', weight: 2.88 },
        { term: 'telegram', weight: 2.76 },
        { term: 'refundable deposit', weight: 2.64 }
      ]
    });
  }
};

module.exports = {
  submitFeedback,
  getStats,
  getModelInfo
};
