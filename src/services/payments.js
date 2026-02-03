const Stripe = require('stripe');
const axios = require('axios');
const db = require('../db');
const { transferQueue } = require('../queues');
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

// Create PaymentIntent for Stripe; if destinationAccountId provided, set transfer_data and application_fee_amount
async function createStripePaymentIntent({ amount_cents, currency = 'NGN', campaignId, userId, destinationAccountId = null }) {
  const params = {
    amount: amount_cents,
    currency,
    metadata: { campaignId, userId: userId || '' }
  };

  if (destinationAccountId) {
    params.transfer_data = { destination: destinationAccountId };
    const feePercent = parseFloat(process.env.PLATFORM_FEE_PERCENT || '0');
    if (!Number.isNaN(feePercent) && feePercent > 0) {
      params.application_fee_amount = Math.round((amount_cents * feePercent) / 100);
    }
  }

  const paymentIntent = await stripe.paymentIntents.create(params);
  return paymentIntent;
}

async function handleStripeSucceeded(paymentIntent) {
  const reference = paymentIntent.id;
  const existing = await db('donations').where({ provider: 'stripe', provider_reference: reference }).first();
  if (existing) return existing;

  const campaignId = paymentIntent.metadata?.campaignId;
  const userId = paymentIntent.metadata?.userId || null;
  const amount = paymentIntent.amount;
  const fee = paymentIntent.application_fee_amount || 0;
  const currency = (paymentIntent.currency || 'NGN').toUpperCase();

  const [donation] = await db('donations').insert({
    campaign_id: campaignId,
    user_id: userId,
    amount_cents: amount,
    fee_cents: fee,
    currency,
    provider: 'stripe',
    provider_reference: reference,
    status: 'succeeded',
    meta: paymentIntent
  }).returning('*');

  await db('campaigns').where({ id: campaignId }).increment('raised_amount_cents', amount);

  return donation;
}

// Paystack flows
async function initializePaystack({ amount_cents, email, campaignId, userId }) {
  const SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (!SECRET) throw new Error('PAYSTACK_SECRET_KEY not configured');
  const res = await axios.post('https://api.paystack.co/transaction/initialize', {
    amount: amount_cents,
    email,
    metadata: { campaignId, userId }
  }, {
    headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' }
  });
  return res.data;
}

async function verifyPaystack(reference) {
  const SECRET = process.env.PAYSTACK_SECRET_KEY;
  const res = await axios.get(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${SECRET}` }
  });
  return res.data;
}

// create transfer on Paystack
async function createPaystackTransfer(recipient_code, amount_cents, reason = 'Payout') {
  const SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (!SECRET) throw new Error('PAYSTACK_SECRET_KEY not configured');
  const payload = { source: 'balance', amount: amount_cents, recipient: recipient_code, reason };
  const res = await axios.post('https://api.paystack.co/transfer', payload, {
    headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' }
  });
  return res.data;
}

async function recordTransferAttempt({ donationId, organizationId, provider = 'paystack', amount_cents }) {
  const [tr] = await db('transfers').insert({
    donation_id: donationId,
    organization_id: organizationId,
    provider,
    amount_cents,
    status: 'pending'
  }).returning('*');
  return tr;
}

async function handlePaystackVerified(data) {
  if (!data || !data.data) throw new Error('Invalid paystack data');
  const { reference, amount, status, currency, metadata } = data.data;
  if (status !== 'success') return null;

  const existing = await db('donations').where({ provider: 'paystack', provider_reference: reference }).first();
  if (existing) return existing;

  const feePercent = parseFloat(process.env.PLATFORM_FEE_PERCENT || '0');
  const platformFee = (!Number.isNaN(feePercent) && feePercent > 0) ? Math.round((amount * feePercent) / 100) : 0;

  const campaignId = metadata?.campaignId;
  const userId = metadata?.userId || null;

  const [donation] = await db('donations').insert({
    campaign_id: campaignId,
    user_id: userId,
    amount_cents: amount,
    fee_cents: platformFee,
    currency: currency || 'NGN',
    provider: 'paystack',
    provider_reference: reference,
    status: 'succeeded',
    meta: data.data
  }).returning('*');

  await db('campaigns').where({ id: campaignId }).increment('raised_amount_cents', amount);

  // schedule transfer job (if org exists and approved)
  const campaign = await db('campaigns').where({ id: campaignId }).first();
  if (campaign && campaign.organization_id) {
    const org = await db('organizations').where({ id: campaign.organization_id }).first();
    if (org && org.paystack_recipient_code && org.is_approved) {
      const netAmount = amount - platformFee;
      const transfer = await recordTransferAttempt({ donationId: donation.id, organizationId: org.id, amount_cents: netAmount });
      // add job to queue with exponential backoff attempts
      await transferQueue.add('doTransfer', { transferId: transfer.id }, {
        attempts: 5,
        backoff: { type: 'exponential', delay: 1000 } // start 1s, 2s, 4s...
      });
    }
  }

  return donation;
}

// retry transfer (used by admin endpoint and worker uses same low-level fn)
async function performTransfer(transferId) {
  const transfer = await db('transfers').where({ id: transferId }).first();
  if (!transfer) throw new Error('Transfer not found');
  const org = await db('organizations').where({ id: transfer.organization_id }).first();
  if (!org || !org.paystack_recipient_code) throw new Error('Organization recipient code not configured');

  try {
    const res = await createPaystackTransfer(org.paystack_recipient_code, transfer.amount_cents, `Donation ${transfer.donation_id}`);
    await db('transfers').where({ id: transferId }).update({
      status: 'succeeded',
      provider_reference: res.data?.id || res.data?.reference || null,
      response: res,
      updated_at: db.fn.now()
    });
    // optionally update donation.meta
    await db('donations').where({ id: transfer.donation_id }).update({
      meta: db.raw("coalesce(meta, '{}'::jsonb) || ?::jsonb", [JSON.stringify({ transfer: res })])
    });
    return res;
  } catch (err) {
    await db('transfers').where({ id: transferId }).update({
      status: 'failed',
      response: err?.response?.data || { message: err.message },
      updated_at: db.fn.now()
    });
    throw err;
  }
}

module.exports = {
  createStripePaymentIntent,
  handleStripeSucceeded,
  initializePaystack,
  verifyPaystack,
  handlePaystackVerified,
  performTransfer
};