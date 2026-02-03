const express = require('express');
const router = express.Router();
const { createStripePaymentIntent, handleStripeSucceeded, initializePaystack, verifyPaystack, handlePaystackVerified } = require('../services/payments');
const { requireAuth } = require('../middleware/auth');
const db = require('../db');
const Stripe = require('stripe');
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

// Create Stripe PaymentIntent
router.post('/stripe/create-payment-intent', requireAuth, async (req, res) => {
  const { campaignId, amount_cents, currency = 'NGN' } = req.body;
  if (!campaignId || !amount_cents) return res.status(400).json({ error: 'Missing fields' });
  try {
    const campaign = await db('campaigns').where({ id: campaignId }).first();
    let destinationAccountId = null;
    if (campaign && campaign.organization_id) {
      const org = await db('organizations').where({ id: campaign.organization_id }).first();
      destinationAccountId = org?.stripe_account_id || null;
    } else if (campaign) {
      const creator = await db('users').where({ id: campaign.creator_id }).first();
      destinationAccountId = creator?.stripe_account_id || null;
    }

    const pi = await createStripePaymentIntent({ amount_cents, currency, campaignId, userId: req.user.id, destinationAccountId });
    const feePercent = parseFloat(process.env.PLATFORM_FEE_PERCENT || '0');
    const application_fee_amount = destinationAccountId && feePercent > 0 ? Math.round((amount_cents * feePercent) / 100) : 0;
    const net_amount = amount_cents - application_fee_amount;

    res.json({ clientSecret: pi.client_secret, id: pi.id, application_fee_amount, net_amount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Stripe webhook (raw body handled by index.js)
router.post('/stripe/webhook', async (req, res) => {
  res.json({ received: true });
});

// Paystack initialize
router.post('/paystack/initialize', requireAuth, async (req, res) => {
  const { campaignId, amount_cents, email } = req.body;
  if (!campaignId || !amount_cents || !email) return res.status(400).json({ error: 'Missing fields' });
  try {
    const feePercent = parseFloat(process.env.PLATFORM_FEE_PERCENT || '0');
    const platform_fee = feePercent > 0 ? Math.round((amount_cents * feePercent) / 100) : 0;
    const net_amount = amount_cents - platform_fee;
    const data = await initializePaystack({ amount_cents, email, campaignId, userId: req.user.id });
    res.json({ data: data.data, platform_fee, net_amount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Paystack verify
router.get('/paystack/verify', async (req, res) => {
  const { reference } = req.query;
  if (!reference) return res.status(400).json({ error: 'Missing reference' });
  try {
    const data = await verifyPaystack(reference);
    if (data && data.data && data.data.status === 'success') {
      const donation = await handlePaystackVerified(data);
      res.json({ data, donation });
    } else {
      res.json({ data });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Paystack webhook
router.post('/paystack/webhook', express.json(), async (req, res) => {
  const event = req.body;
  if (event && event.event === 'charge.success') {
    try {
      const reference = event.data.reference;
      const verifyResp = await verifyPaystack(reference);
      await handlePaystackVerified(verifyResp);
    } catch (err) {
      console.error('Error handling paystack webhook', err);
    }
  }
  res.json({ received: true });
});

module.exports = router;