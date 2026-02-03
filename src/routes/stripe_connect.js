const express = require('express');
const router = express.Router();
const Stripe = require('stripe');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const db = require('../db');

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

/**
 * POST /api/stripe/create-account
 * Creates a Stripe Express account for the authenticated user and returns an onboarding URL.
 * If the user already has a stripe_account_id we return the onboarding link for that account.
 */
router.post('/create-account', requireAuth, async (req, res) => {
  try {
    const user = await db('users').where({ id: req.user.id }).first();
    if (!user) return res.status(404).json({ error: 'User not found' });

    // If user already has a connected account, create account link for onboarding refresh
    if (user.stripe_account_id) {
      const accountLink = await stripe.accountLinks.create({
        account: user.stripe_account_id,
        refresh_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/profile?status=refresh`,
        return_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/profile?status=success`,
        type: 'account_onboarding'
      });
      return res.json({ accountId: user.stripe_account_id, url: accountLink.url });
    }

    // Create a new Express account
    const account = await stripe.accounts.create({
      type: 'express',
      country: process.env.STRIPE_ACCOUNT_COUNTRY || 'NG',
      email: user.email,
      business_type: 'individual'
    });

    // Persist to user's row
    await db('users').where({ id: user.id }).update({ stripe_account_id: account.id });

    // Create account link for onboarding
    const accountLink = await stripe.accountLinks.create({
      account: account.id,
      refresh_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/profile?status=refresh`,
      return_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/profile?status=success`,
      type: 'account_onboarding'
    });

    res.json({ accountId: account.id, url: accountLink.url });
  } catch (err) {
    console.error('Error creating stripe account for user', err);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * POST /api/stripe/login-link
 * Create a login link for a connected user's Stripe Express dashboard.
 */
router.post('/login-link', requireAuth, async (req, res) => {
  try {
    const user = await db('users').where({ id: req.user.id }).first();
    if (!user || !user.stripe_account_id) return res.status(400).json({ error: 'No connected account' });

    const link = await stripe.accounts.createLoginLink(user.stripe_account_id);
    res.json({ url: link.url });
  } catch (err) {
    console.error('Error creating stripe login link', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;