const crypto = require('crypto');
const axios = require('axios');
const { db } = require('../config/db');

// Server-enforced one-time price: ₹99 = 9900 paise
const PREMIUM_AMOUNT_PAISE = 9900;
const PREMIUM_CURRENCY = 'INR';

const timingSafeHexEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const verifyCheckoutSignature = ({ orderId, paymentId, signature, secret }) => {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return timingSafeHexEqual(expected, signature);
};

const verifyWebhookSignature = ({ rawBody, signature, secret }) => {
  if (!rawBody || !signature || !secret) return false;
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), 'utf8');
  const expected = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  return timingSafeHexEqual(expected, signature);
};

const createOrder = async (req, res) => {
  try {
    const userId = req.user?.userId || req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required to create a payment order' });
    }

    const alreadyPremium = await db.isUserPremium(userId);
    if (alreadyPremium) {
      return res.json({ alreadyPremium: true, isPremium: true });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      const orderId = `order_demo_${userId}_${Date.now()}`;
      await db.createPayment({
        userId,
        orderId,
        amount: PREMIUM_AMOUNT_PAISE,
        currency: PREMIUM_CURRENCY,
        status: 'created'
      });

      return res.json({
        mode: 'sandbox_demo',
        orderId,
        amount: PREMIUM_AMOUNT_PAISE,
        currency: PREMIUM_CURRENCY,
        keyId: null,
        message: 'Razorpay test keys not configured in backend/.env; running in local test mode.'
      });
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const orderRes = await axios.post(
      'https://api.razorpay.com/v1/orders',
      {
        amount: PREMIUM_AMOUNT_PAISE,
        currency: PREMIUM_CURRENCY,
        receipt: `hs_prem_${userId}_${Date.now()}`,
        notes: { userId: String(userId), plan: 'premium_one_time' }
      },
      {
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json'
        },
        timeout: 8000
      }
    );

    const orderId = orderRes.data.id;
    await db.createPayment({
      userId,
      orderId,
      amount: orderRes.data.amount,
      currency: orderRes.data.currency,
      status: 'created'
    });

    res.json({
      mode: 'razorpay',
      orderId,
      amount: orderRes.data.amount,
      currency: orderRes.data.currency,
      keyId
    });
  } catch (err) {
    console.error('Razorpay createOrder error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to initialize Razorpay order' });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const userId = req.user?.userId || req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      mode
    } = req.body;

    if (!razorpay_order_id) {
      return res.status(400).json({ error: 'razorpay_order_id is required' });
    }

    const existing = await db.getPaymentByOrderId(razorpay_order_id);
    if (!existing) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (Number(existing.user_id) !== Number(userId)) {
      return res.status(403).json({ error: 'Order does not belong to current user' });
    }

    // Idempotent handling for duplicate verification calls
    if (existing.status === 'paid' || existing.status === 'captured') {
      await db.grantUserPremium(userId);
      return res.json({
        verified: true,
        isPremium: true,
        duplicate: true,
        paymentId: existing.payment_id
      });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (mode === 'sandbox_demo' && !keySecret) {
      const demoPayId = razorpay_payment_id || `pay_demo_${Date.now()}`;
      await db.updatePaymentByOrderId(razorpay_order_id, { paymentId: demoPayId, status: 'paid' });
      await db.grantUserPremium(userId);
      return res.json({ verified: true, isPremium: true, paymentId: demoPayId });
    }

    if (!razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing Razorpay payment verification fields' });
    }

    const isValid = verifyCheckoutSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
      secret: keySecret
    });

    if (!isValid) {
      await db.updatePaymentByOrderId(razorpay_order_id, { paymentId: razorpay_payment_id, status: 'signature_failed' });
      return res.status(400).json({ error: 'Invalid Razorpay payment signature' });
    }

    await db.updatePaymentByOrderId(razorpay_order_id, { paymentId: razorpay_payment_id, status: 'paid' });
    await db.grantUserPremium(userId);

    res.json({ verified: true, isPremium: true, paymentId: razorpay_payment_id });
  } catch (err) {
    console.error('Razorpay verifyPayment error:', err.message);
    res.status(500).json({ error: 'Payment verification failed' });
  }
};

const handleWebhook = async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;

    if (!verifyWebhookSignature({ rawBody: req.body, signature, secret: webhookSecret })) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }

    const eventPayload = JSON.parse(Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body));
    const event = eventPayload.event;
    const paymentEntity = eventPayload.payload?.payment?.entity;
    const orderEntity = eventPayload.payload?.order?.entity;

    const orderId = paymentEntity?.order_id || orderEntity?.id;
    const paymentId = paymentEntity?.id || null;

    if (!orderId) {
      return res.json({ received: true, ignored: true });
    }

    const existing = await db.getPaymentByOrderId(orderId);
    if (!existing) {
      return res.json({ received: true, ignored: true });
    }

    // Idempotent: if already captured/paid, do nothing
    if (existing.status === 'captured' || existing.status === 'paid') {
      await db.grantUserPremium(existing.user_id);
      return res.json({ received: true, duplicate: true });
    }

    if (event === 'payment.captured' || event === 'order.paid') {
      await db.updatePaymentByOrderId(orderId, { paymentId, status: 'captured' });
      await db.grantUserPremium(existing.user_id);
    } else if (event === 'payment.failed') {
      await db.updatePaymentByOrderId(orderId, { paymentId, status: 'failed' });
    }

    res.json({ received: true });
  } catch (err) {
    console.error('Razorpay webhook error:', err.message);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
};

const markPaymentFailedOrCancelled = async (req, res) => {
  try {
    const userId = req.user?.userId || req.user?.id;
    const { orderId, status = 'cancelled' } = req.body;
    if (!userId || !orderId) return res.status(400).json({ error: 'orderId required' });

    const existing = await db.getPaymentByOrderId(orderId);
    if (existing && Number(existing.user_id) === Number(userId) && existing.status === 'created') {
      await db.updatePaymentByOrderId(orderId, { status: status === 'failed' ? 'failed' : 'cancelled' });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update payment status' });
  }
};

const getPremiumStatus = async (req, res) => {
  try {
    const userId = req.user?.userId || req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Authentication required' });
    const isPremium = await db.isUserPremium(userId);
    const receipt = isPremium ? await db.getLatestPaymentByUserId(userId) : null;
    res.json({ isPremium, receipt });
  } catch (err) {
    res.status(500).json({ error: 'Failed to check premium status' });
  }
};

module.exports = {
  PREMIUM_AMOUNT_PAISE,
  verifyCheckoutSignature,
  verifyWebhookSignature,
  createOrder,
  verifyPayment,
  handleWebhook,
  markPaymentFailedOrCancelled,
  getPremiumStatus
};
