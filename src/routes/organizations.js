const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

// create org
router.post('/', requireAuth, async (req, res) => {
  const { name, type = 'ngo', metadata } = req.body;
  if (!name) return res.status(400).json({ error: 'Missing name' });
  try {
    const [org] = await db('organizations').insert({ name, type, metadata }).returning('*');
    // notify admins
    const { sendAdminNotification } = require('../services/mailer');
    sendAdminNotification('New organization requested', `Org ${org.name} created, pending approval`, null).catch(console.error);
    res.status(201).json({ data: org });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// list organizations
router.get('/list', async (req, res) => {
  try {
    const orgs = await db('organizations').select('*').orderBy('created_at', 'desc');
    res.json({ data: orgs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// get org detail
router.get('/:id', async (req, res) => {
  try {
    const org = await db('organizations').where({ id: req.params.id }).first();
    if (!org) return res.status(404).json({ error: 'Not found' });
    res.json({ data: org });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;