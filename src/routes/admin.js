const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const validateParams = require('../middleware/validateParams');
const { idParamSchema } = require('../validation/schemas');
const { performTransfer } = require('../services/payments');
const { createAudit } = require('../services/audit');
const { promoteUser } = require('../services/adminService');
const logger = require('../logger');

// Existing endpoints for organizations and transfers should be present above (not repeated here).
// This file focuses on added/updated endpoints: /users, /promote/:id, /audits

// GET /api/admin/users
router.get('/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    const users = await db('users')
      .select('id', 'name', 'email', 'role', 'account_type', 'is_approved', 'created_at')
      .orderBy('created_at', 'desc')
      .limit(200);
    res.json({ data: users });
  } catch (err) {
    logger.error('GET /api/admin/users error', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/admin/promote/:id  -> promote user to admin (validated)
router.post('/promote/:id', requireAuth, requireAdmin, validateParams(idParamSchema), async (req, res) => {
  const targetId = req.paramsValidated.id;
  try {
    const result = await promoteUser(req.user, targetId);
    res.json({ data: result });
  } catch (err) {
    logger.error('Error promoting user', { err, targetId });
    if (err.code === 'NOT_FOUND') return res.status(404).json({ error: 'User not found' });
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/admin/audits - list audit logs (paginated)
router.get('/audits', requireAuth, requireAdmin, async (req, res) => {
  const { page = 1, limit = 50 } = req.query;
  const p = Math.max(1, parseInt(page, 10));
  const l = Math.min(200, Math.max(1, parseInt(limit, 10)));
  const offset = (p - 1) * l;
  try {
    const rows = await db('audits').select('*').orderBy('created_at', 'desc').limit(l).offset(offset);
    res.json({ data: rows, page: p, limit: l });
  } catch (err) {
    logger.error('GET /api/admin/audits error', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;